#!/usr/bin/env python3
"""Build and deploy the server checkout, preserving host environment files."""

import datetime
from contextlib import contextmanager
import fcntl
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import parse_qs, unquote, urlsplit

RUNTIME = ("dist", "migrations", "vendor", "node_modules", "scripts", "package.json", "drizzle.config.cjs", "ecosystem.config.cjs")
PROTECTED = ("--exclude=.env", "--exclude=.env.*")


class DeployError(Exception):
    pass


def run(command, *, cwd=None, env=None, log=None, capture=False):
    result = subprocess.run(command, cwd=cwd, env=env, stdout=subprocess.PIPE if capture else log,
                            stderr=subprocess.PIPE if capture else log, text=True, timeout=1800)
    if result.returncode:
        # Keep URLs, credentials, and database diagnostics out of the journal.
        raise DeployError(f"{Path(command[0]).name} failed; deployment stopped.")
    return result.stdout.strip() if capture else None


def sync(source, destination, *, data=False, public=False, log=None):
    command = ["rsync", "--archive", "--delete", *PROTECTED]
    if data:
        command.append("--exclude=data/")
    if public:
        command.append("--chmod=D755,F644")
    run([*command, str(source) + "/", str(destination) + "/"], log=log)


def backup_environments(backup, bases):
    for label, base in bases.items():
        for directory in (base, base / "dist"):
            for source in directory.glob(".env*"):
                if source.is_file():
                    target = backup / "env" / label / source.relative_to(base)
                    target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
                    shutil.copyfile(source, target)
                    target.chmod(0o600)
                    if source.read_bytes() != target.read_bytes():
                        raise DeployError("Environment backup verification failed.")


def snapshot_environments(bases):
    return {source: source.read_bytes() for base in bases for directory in (base, base / "dist")
            for source in directory.glob(".env*") if source.is_file()}


def restore_missing_environments(backup, bases):
    for label, base in bases.items():
        saved = backup / "env" / label
        for source in saved.rglob(".env*"):
            if not source.is_file():
                continue
            target = base / source.relative_to(saved)
            if not target.exists():
                target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
                # Exclusive creation also protects a file recreated by an operator.
                try:
                    with target.open("xb") as output:
                        output.write(source.read_bytes())
                except FileExistsError:
                    continue
                target.chmod(0o600)
                if target.read_bytes() != source.read_bytes():
                    raise DeployError("Restored environment file did not match its backup.")
                print(f"Restored missing environment file: {label}/{source.relative_to(saved)}", flush=True)


@contextmanager
def protect_environments(backup, bases):
    backup_environments(backup, bases)
    try:
        yield
    finally:
        restore_missing_environments(backup, bases)


def verify_environments(originals):
    if any(not path.is_file() or path.read_bytes() != content for path, content in originals.items()):
        raise DeployError("A live environment file changed; operator inspection required.")


def runtime_env(api):
    script = "const fs=require('fs'),d=require('dotenv');process.stdout.write(JSON.stringify({...d.parse(fs.readFileSync('.env')),...d.parse(fs.readFileSync('dist/.env'))}));"
    return {**os.environ, **json.loads(run(["node", "-e", script], cwd=api, capture=True))}


def dump_environment(environment):
    connection = urlsplit(environment["DATABASE_URL"])
    if connection.scheme not in ("postgres", "postgresql"):
        raise DeployError("Unsupported PostgreSQL connection configuration.")
    result = {**environment, "PGHOST": connection.hostname or "localhost",
              "PGPORT": str(connection.port or 5432), "PGDATABASE": unquote(connection.path.lstrip("/")),
              "PGUSER": unquote(connection.username or ""), "PGPASSWORD": unquote(connection.password or "")}
    query = parse_qs(connection.query)
    for key, variable in {"sslmode": "PGSSLMODE", "sslrootcert": "PGSSLROOTCERT", "sslcert": "PGSSLCERT", "sslkey": "PGSSLKEY", "connect_timeout": "PGCONNECT_TIMEOUT"}.items():
        if key in query:
            result[variable] = query[key][-1]
    return result


def copy_runtime(source, destination, log):
    destination.mkdir(parents=True, exist_ok=True)
    for name in RUNTIME:
        item = source / name
        if not item.exists():
            raise DeployError(f"Missing runtime component: {name}.")
        if item.is_dir():
            sync(item, destination / name, data=name == "dist", log=log)
        else:
            shutil.copyfile(item, destination / name)


def deploy():
    os.umask(0o077)
    home = Path.home()
    repo = Path(os.environ.get("MEDQUEUE_REPO", home / "medqueue-repo")).resolve()
    live = Path(os.environ.get("MEDQUEUE_LIVE", "/var/www/medqueue")).resolve()
    state = Path(os.environ.get("MEDQUEUE_STATE", home / ".local/state/medqueue-branch-check")).resolve()
    backup_root = home / "medqueue-backup"
    expected = os.environ.get("MEDQUEUE_EXPECTED_COMMIT", "")
    if len(expected) not in (40, 64) or any(c not in "0123456789abcdef" for c in expected):
        raise DeployError("An exact expected commit is required.")
    state.mkdir(parents=True, exist_ok=True, mode=0o700)
    backup_root.mkdir(parents=True, exist_ok=True, mode=0o700)
    backup_root.chmod(0o700)
    with (state / "deploy.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
        backup = backup_root / f"release-{stamp}-{expected[:12]}"
        backup.mkdir(mode=0o700)
        print(f"Preparing {expected[:12]}; backup={backup}", flush=True)
        bases = {"live/api": live / "api", "live/web": live / "web",
                 "repo/api": repo / "apps/api", "repo/web": repo / "apps/web"}
        with (backup / "deployment.log").open("w") as log, protect_environments(backup, bases):
            original_environments = snapshot_environments([live / "api", live / "web"])
            if run(["git", "status", "--porcelain"], cwd=repo, capture=True):
                raise DeployError("Checkout has local changes; refusing to overwrite them.")
            if run(["git", "branch", "--show-current"], cwd=repo, capture=True) != "develop":
                raise DeployError("Deployment checkout must be on develop.")
            run(["git", "fetch", "origin", "develop"], cwd=repo, capture=True)
            if run(["git", "rev-parse", "FETCH_HEAD"], cwd=repo, capture=True) != expected:
                raise DeployError("Remote changed during preparation; retry on the next check.")
            removed = run(["git", "diff", "--name-only", "--diff-filter=D", "HEAD", expected, "--", "apps/api", "apps/web"], cwd=repo, capture=True)
            if any(Path(name).name.startswith(".env") for name in removed.splitlines()):
                raise DeployError("Release would delete an API or web environment file; refusing to pull.")
            # Pin pull to the observed develop commit so a concurrent push cannot bypass the check.
            run(["git", "pull", "--ff-only", "origin", expected], cwd=repo, capture=True)
            if run(["git", "rev-parse", "HEAD"], cwd=repo, capture=True) != expected:
                raise DeployError("Remote changed during preparation; retry on the next check.")
            build_env = {**os.environ, "PUPPETEER_SKIP_DOWNLOAD": "true", "GIT_TERMINAL_PROMPT": "0"}
            print("Installing dependencies and checking source.", flush=True)
            for command in (["pnpm", "install", "--frozen-lockfile"],
                            ["pnpm", "--filter", "@medqueue/api", "test:unit"],
                            ["pnpm", "--filter", "@medqueue/web", "test:unit"]):
                run(command, cwd=repo, env=build_env, log=log)
            # This is release production, not an additional validation build.
            print("Building the API and web release.", flush=True)
            run(["pnpm", "bundle:production"], cwd=repo, env=build_env, log=log)
            with tempfile.TemporaryDirectory(prefix="release-", dir=state) as staging:
                staged = Path(staging)
                shutil.copytree(repo / "production/api", staged / "api")
                shutil.copytree(repo / "production/web", staged / "web")
                api = staged / "api"
                environment = runtime_env(live / "api")
                # Migrations use host configuration without copying secrets into a release.
                run(["npm", "install", "--omit=dev", "--no-audit", "--no-fund"], cwd=api,
                    env={**environment, "PUPPETEER_SKIP_DOWNLOAD": "true"}, log=log)
                print("Backing up the deployed runtime and database.", flush=True)
                copy_runtime(live / "api", backup / "runtime/api", log)
                sync(live / "web", backup / "runtime/web", log=log)
                database = backup / "database.dump"
                run(["pg_dump", "--no-password", "--format=custom", "--file", str(database)],
                    env=dump_environment(environment), capture=True)
                run(["pg_restore", "--list", str(database)], capture=True)
                if not database.stat().st_size:
                    raise DeployError("Database backup is empty.")
                # Preserve relative encryption-key and upload paths for migration tooling.
                for name in ("secrets", "src"):
                    source = live / "api" / name
                    if source.exists():
                        (api / name).symlink_to(source, target_is_directory=True)
                print("Backups complete. Applying migrations and deploying files.", flush=True)
                run(["pm2", "stop", "medqueue-api", "medqueue-expiry-worker"], log=log)
                try:
                    run(["npm", "run", "db:migrate"], cwd=api, env=environment, capture=True)
                except Exception:
                    # Partial schema changes cannot safely be reversed by restoring files.
                    raise DeployError("Migration failed; services remain stopped for operator recovery. Database backup retained.")
                try:
                    copy_runtime(api, live / "api", log)
                    sync(staged / "web", live / "web", public=True, log=log)
                    restore_missing_environments(backup, bases)
                    verify_environments(original_environments)
                    run(["pm2", "startOrReload", "ecosystem.config.cjs", "--env", "production", "--update-env"],
                        cwd=live / "api", log=log)
                    run(["curl", "--fail", "--silent", "--retry", "12", "--retry-connrefused",
                         "--retry-delay", "2", "--max-time", "5", "http://127.0.0.1:5000/api/health"], capture=True)
                    processes = json.loads(run(["pm2", "jlist"], capture=True))
                    online = {p["name"] for p in processes if p["pm2_env"]["status"] == "online"}
                    if not {"medqueue-api", "medqueue-expiry-worker"}.issubset(online):
                        raise DeployError("Both application processes must be online.")
                    run(["pm2", "save"], log=log)
                except Exception:
                    print("Activation failed; restoring previous application files.", flush=True)
                    run(["pm2", "stop", "medqueue-api", "medqueue-expiry-worker"], log=log)
                    copy_runtime(backup / "runtime/api", live / "api", log)
                    sync(backup / "runtime/web", live / "web", public=True, log=log)
                    restore_missing_environments(backup, bases)
                    verify_environments(original_environments)
                    run(["pm2", "startOrReload", "ecosystem.config.cjs", "--env", "production", "--update-env"], cwd=live / "api", log=log)
                    raise DeployError("Activation failed; application files restored. Database migrations remain applied.")
            (backup / "result.json").write_text(json.dumps({"commit": expected, "status": "deployed"}) + "\n")
            print(f"Deployed {expected[:12]}; API healthy and both processes online.", flush=True)


if __name__ == "__main__":
    try:
        deploy()
    except Exception as error:
        print(str(error) if isinstance(error, DeployError) else "Deployment failed; inspect private backup logs and service status.", flush=True)
        sys.exit(1)

#!/usr/bin/env python3
"""Record remote branch changes without altering the checkout or running code."""

import argparse
import datetime
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time


class CheckError(Exception):
    """An intentionally sanitized failure safe for operational logs."""


def git(repo, *arguments):
    try:
        result = subprocess.run(
            ["git", "-C", str(repo), *arguments],
            env={**os.environ, "GIT_TERMINAL_PROMPT": "0"},
            capture_output=True,
            text=True,
            timeout=45,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        raise CheckError("Git could not complete; check connectivity and Git installation.") from error
    if result.returncode:
        # Git errors can include credential-bearing remote URLs. Never log them.
        raise CheckError("Git check failed; check repository access, credentials, and branch.")
    return result.stdout.strip()


def check(repo, branch, previous):
    git(repo, "check-ref-format", f"refs/heads/{branch}")
    checkout = git(repo, "rev-parse", "HEAD")
    checkout_branch = git(repo, "symbolic-ref", "--short", "HEAD")
    remote = git(repo, "ls-remote", "--exit-code", "origin", f"refs/heads/{branch}")
    entries = [line.split() for line in remote.splitlines()]
    matches = [entry[0] for entry in entries if len(entry) == 2 and entry[1] == f"refs/heads/{branch}"]
    if len(matches) != 1 or len(matches[0]) not in (40, 64):
        raise CheckError("Git returned an invalid branch reference.")
    try:
        int(matches[0], 16)
    except ValueError as error:
        raise CheckError("Git returned an invalid commit ID.") from error
    commit = matches[0]
    return {
        "branch": branch,
        "checkout_branch": checkout_branch,
        "checkout_commit": checkout,
        "remote_commit": commit,
        "remote_changed": previous.get("remote_commit") not in (None, commit),
        "update_available": commit != checkout,
        "status": "ok",
    }


def write_status(path, status):
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as output:
        temporary = Path(output.name)
        try:
            json.dump(status, output, indent=2)
            output.write("\n")
            output.flush()
            os.fsync(output.fileno())
        except BaseException:
            temporary.unlink(missing_ok=True)
            raise
    try:
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def main():
    import fcntl  # Linux service; the pure check logic is also testable elsewhere.

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=Path.home() / "medqueue-repo")
    parser.add_argument("--branch", default="develop")
    parser.add_argument("--state-dir", type=Path, default=Path.home() / ".local/state/medqueue-branch-check")
    parser.add_argument("--deploy-command", type=Path, help="Installed deployment executable to run for new releases")
    args = parser.parse_args()
    os.umask(0o077)
    args.state_dir.mkdir(parents=True, exist_ok=True, mode=0o700)
    with (args.state_dir / "check.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return 0
        path = args.state_dir / "status.json"
        try:
            previous = json.loads(path.read_text()) if path.exists() else {}
        except (OSError, ValueError):
            previous = {}
        timestamp = datetime.datetime.now(datetime.timezone.utc).isoformat()
        try:
            status = check(args.repo, args.branch, previous)
        except CheckError as error:
            write_status(path, {**previous, "checked_at": timestamp, "status": "error", "error": str(error)})
            print(str(error), flush=True)
            return 1
        status["checked_at"] = timestamp
        for key in ("deployed_commit", "deployment_status", "deployment_finished_at", "failed_commit", "failed_at"):
            if key in previous:
                status[key] = previous[key]
        write_status(path, status)
        if previous.get("status") != "ok" or any(
            previous.get(key) != status[key] for key in ("remote_commit", "checkout_commit", "checkout_branch")
        ):
            state = "update available" if status["update_available"] else "checkout matches remote"
            print(f"{args.branch}: {state}; remote={status['remote_commit'][:12]}, checkout={status['checkout_commit'][:12]}", flush=True)
        if args.deploy_command and status.get("deployed_commit") != status["remote_commit"]:
            if status.get("failed_commit") == status["remote_commit"] and time.time() - status.get("failed_at", 0) < 600:
                return 0
            status["deployment_status"] = "running"
            write_status(path, status)
            try:
                result = subprocess.run(
                    [str(args.deploy_command)],
                    env={**os.environ, "MEDQUEUE_REPO": str(args.repo.resolve()),
                         "MEDQUEUE_STATE": str(args.state_dir.resolve()),
                         "MEDQUEUE_EXPECTED_COMMIT": status["remote_commit"], "GIT_TERMINAL_PROMPT": "0"},
                    timeout=2400,
                )
                successful = result.returncode == 0
            except (OSError, subprocess.TimeoutExpired):
                successful = False
            status["deployment_status"] = "deployed" if successful else "failed"
            if successful:
                status["deployed_commit"] = status["remote_commit"]
                status["checkout_commit"] = status["remote_commit"]
                status["update_available"] = False
                status.pop("failed_commit", None)
                status.pop("failed_at", None)
            else:
                status["failed_commit"] = status["remote_commit"]
                status["failed_at"] = time.time()
            status["deployment_finished_at"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
            write_status(path, status)
            if not successful:
                return 1
        return 0


if __name__ == "__main__":
    raise SystemExit(main())

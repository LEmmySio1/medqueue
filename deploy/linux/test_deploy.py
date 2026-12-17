"""Verify deployment file protection without accessing the live application."""

import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("deploy", Path(__file__).with_name("deploy.py"))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)


class DeploymentTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)

    def test_sync_preserves_nested_environment_files_and_mutable_data(self):
        source, live = self.root / "source", self.root / "live"
        source.mkdir()
        (live / "data").mkdir(parents=True)
        (live / "nested").mkdir()
        for name in (".env", ".env.local", "nested/.env", "data/settings.json"):
            (live / name).write_text("host-owned")
        (source / ".env").write_text("release-default")
        (source / "index.js").write_text("new runtime")
        (live / "stale.js").write_text("stale")
        deploy.sync(source, live, data=True)
        for name in (".env", ".env.local", "nested/.env", "data/settings.json"):
            self.assertEqual((live / name).read_text(), "host-owned")
        self.assertEqual((live / "index.js").read_text(), "new runtime")
        self.assertFalse((live / "stale.js").exists())

    def test_environment_backups_are_private_and_originals_remain(self):
        api = self.root / "api"
        (api / "dist").mkdir(parents=True)
        (api / ".env").write_text("private-value")
        (api / "dist/.env").write_text("runtime-value")
        backup = self.root / "backup"
        deploy.backup_environments(backup, {"live/api": api})
        for relative in (".env", "dist/.env"):
            copy = backup / "env/live/api" / relative
            self.assertEqual(copy.read_bytes(), (api / relative).read_bytes())
            self.assertEqual(copy.stat().st_mode & 0o777, 0o600)

    def test_web_assets_are_readable_without_changing_env_permissions(self):
        source, live = self.root / "source", self.root / "web"
        source.mkdir()
        live.mkdir()
        (source / "index.html").write_text("new page")
        (source / "index.html").chmod(0o600)
        (live / ".env").write_text("host-owned")
        (live / ".env").chmod(0o600)
        deploy.sync(source, live, public=True)
        self.assertEqual((live / "index.html").stat().st_mode & 0o777, 0o644)
        self.assertEqual((live / ".env").stat().st_mode & 0o777, 0o600)

    def test_database_secret_is_passed_through_environment(self):
        result = deploy.dump_environment({"DATABASE_URL": "postgresql://user:p%40ss@localhost:5432/example?sslmode=require"})
        self.assertEqual(result["PGPASSWORD"], "p@ss")
        self.assertEqual(result["PGDATABASE"], "example")
        self.assertEqual(result["PGSSLMODE"], "require")

    def test_detects_live_environment_deletion(self):
        api = self.root / "api"
        api.mkdir()
        original = api / ".env"
        original.write_text("host-owned")
        snapshot = deploy.snapshot_environments([api])
        deploy.verify_environments(snapshot)
        original.unlink()
        with self.assertRaises(deploy.DeployError):
            deploy.verify_environments(snapshot)

    def test_restores_missing_env_from_backup_without_overwriting_existing_files(self):
        api = self.root / "api"
        (api / "dist").mkdir(parents=True)
        (api / ".env").write_text("original secret")
        (api / "dist/.env").write_text("runtime config")
        backup = self.root / "backup"
        bases = {"live/api": api}
        deploy.backup_environments(backup, bases)
        (api / ".env").unlink()
        (api / "dist/.env").write_text("operator update")
        deploy.restore_missing_environments(backup, bases)
        self.assertEqual((api / ".env").read_text(), "original secret")
        self.assertEqual((api / ".env").stat().st_mode & 0o777, 0o600)
        self.assertEqual((api / "dist/.env").read_text(), "operator update")

    def test_failed_deployment_also_restores_missing_env(self):
        web = self.root / "web"
        web.mkdir()
        (web / ".env").write_text("web config")
        with self.assertRaises(RuntimeError):
            with deploy.protect_environments(self.root / "backup", {"live/web": web}):
                (web / ".env").unlink()
                raise RuntimeError("simulated release failure")
        self.assertEqual((web / ".env").read_text(), "web config")


if __name__ == "__main__":
    unittest.main()

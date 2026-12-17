"""Exercise branch detection against a temporary local Git remote."""

import importlib.util
from pathlib import Path
import subprocess
import tempfile
import unittest
import json
import sys

spec = importlib.util.spec_from_file_location("checker", Path(__file__).with_name("check-branch.py"))
checker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checker)


class BranchCheckTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        root = Path(self.temporary.name)
        self.remote = root / "remote.git"
        self.repo = root / "repo"
        self.run_git("init", "--bare", str(self.remote))
        self.run_git("init", "-b", "develop", str(self.repo))
        self.run_git("-C", str(self.repo), "remote", "add", "origin", str(self.remote))
        self.commit("initial")
        self.run_git("-C", str(self.repo), "push", "origin", "develop")

    def run_git(self, *args):
        return subprocess.check_output(["git", *args], stderr=subprocess.DEVNULL, text=True).strip()

    def commit(self, message):
        self.run_git("-C", str(self.repo), "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--allow-empty", "-m", message)

    def test_tracks_remote_changes_without_updating_checkout(self):
        initial = checker.check(self.repo, "develop", {})
        self.assertFalse(initial["update_available"])
        self.assertFalse(initial["remote_changed"])
        self.commit("new remote commit")
        self.run_git("-C", str(self.repo), "push", "origin", "develop")
        self.run_git("-C", str(self.repo), "reset", "--hard", initial["checkout_commit"])
        status = checker.check(self.repo, "develop", initial)
        self.assertTrue(status["remote_changed"])
        self.assertTrue(status["update_available"])
        self.assertEqual(status["checkout_commit"], initial["checkout_commit"])
        self.assertFalse(checker.check(self.repo, "develop", status)["remote_changed"])

    def test_missing_remote_preserves_sanitized_error(self):
        self.run_git("-C", str(self.repo), "remote", "set-url", "origin", "https://secret-user:secret-token@127.0.0.1:1/no-repo")
        with self.assertRaises(checker.CheckError) as result:
            checker.check(self.repo, "develop", {})
        self.assertNotIn("secret", str(result.exception))

    def test_invalid_branch_is_rejected(self):
        with self.assertRaises(checker.CheckError):
            checker.check(self.repo, "develop invalid", {})

    def test_status_is_replaced_with_valid_json(self):
        path = Path(self.temporary.name) / "status.json"
        checker.write_status(path, {"status": "ok"})
        checker.write_status(path, {"status": "error"})
        self.assertEqual(json.loads(path.read_text()), {"status": "error"})

    def run_checker(self, exit_code):
        root = Path(self.temporary.name)
        hook = root / "deploy-hook"
        hook.write_text("#!/usr/bin/python3\nfrom pathlib import Path\nimport os,sys\np=Path(os.environ['MEDQUEUE_STATE'])/'attempts'\np.write_text(p.read_text()+'x' if p.exists() else 'x')\nsys.exit(" + str(exit_code) + ")\n")
        hook.chmod(0o700)
        return subprocess.run([sys.executable, str(Path(__file__).with_name("check-branch.py")),
                               "--repo", str(self.repo), "--state-dir", str(root / "state"),
                               "--deploy-command", str(hook)], capture_output=True, text=True)

    def test_successful_deployment_is_not_repeated(self):
        self.assertEqual(self.run_checker(0).returncode, 0)
        self.assertEqual(self.run_checker(0).returncode, 0)
        root = Path(self.temporary.name) / "state"
        status = json.loads((root / "status.json").read_text())
        self.assertEqual(status["deployment_status"], "deployed")
        self.assertEqual(status["deployed_commit"], status["remote_commit"])
        self.assertEqual((root / "attempts").read_text(), "x")

    def test_failed_deployment_retries_are_throttled(self):
        self.assertEqual(self.run_checker(1).returncode, 1)
        self.assertEqual(self.run_checker(1).returncode, 0)
        root = Path(self.temporary.name) / "state"
        status = json.loads((root / "status.json").read_text())
        self.assertEqual(status["deployment_status"], "failed")
        self.assertNotIn("deployed_commit", status)
        self.assertEqual((root / "attempts").read_text(), "x")


if __name__ == "__main__":
    unittest.main()

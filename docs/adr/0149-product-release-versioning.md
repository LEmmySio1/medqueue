# 0149. Version MedQueue Flow releases

The root workspace manifest defines one product release number in `major.minor.patch` format. `1.0.0` is the first version assigned to the deployed product. Package versions continue to identify individual workspace packages.

The API build writes its release number to `dist/release.json` with the commit when the checkout is clean. The portable deployment carries the same file in API runtime backups and restores it with the build. The root-only status endpoint reads that file for the running version and reads the target commit's manifest from the deployment checkout after it becomes available locally.

The existing short commit fields continue to identify builds and let the card display a target before its release number is available. The branch checker continues to track deployment progress by commit so separate builds of the same release remain distinguishable.

GitHub Actions writes a version commit after changes arrive on `develop`. Starting at the latest committed root version change, it processes pending first-parent commits in order. A `feat` subject on a newly merged commit or a GitHub merge's PR title increments the minor version and resets the patch. Other changes increment the patch. An intentionally committed version sets a fresh baseline for subsequent changes.

Workflow runs are serialized and retry against the latest branch tip if it advances during the push. The generated commit uses the repository workflow token, which prevents a recursive push-triggered workflow. The deployment checker still polls by commit and can see the merge before the generated version commit is available.

The automated workflow starts at `1.1.7`, estimated by replaying `develop` from the October 30, 2026 Linux rollout at `1.0.0`. The Linux Nginx origin commit `d30095d8` and the later rollout candidates through `55ae986e` produce the same number at `1abe66f6`. Linux production directory timestamps establish the earliest observed deploy files on October 30. The exact public cutover commit is unknown.

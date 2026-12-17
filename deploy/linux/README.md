# Linux deployment operations

## Monitor the develop branch

The server checks GitHub's `refs/heads/develop` every minute as `naviciroel`,
using the existing Git authentication in `/home/naviciroel/medqueue-repo`.
When a commit has not been deployed successfully, the service pulls that exact
`develop` commit, installs dependencies, runs API and web unit tests, builds the
portable release, installs API runtime packages, completes backups, applies API
migrations, deploys API/web files, and reloads PM2. It requires Python 3, Git,
Node.js 22+, pnpm, npm, rsync, PostgreSQL client tools, PM2, and unattended read
access to the private repository. Never embed tokens in tracked
files or service units; use the account's credential helper. Rotate exposed
tokens and limit repository access to the required scope.

Install from a reviewed checkout (these units target this server's account):

```bash
sudo install -d -m 755 /usr/local/libexec
sudo install -m 755 deploy/linux/check-branch.py /usr/local/libexec/medqueue-check-branch.py
sudo install -m 755 deploy/linux/deploy.py /usr/local/libexec/medqueue-deploy.py
sudo install -m 644 deploy/linux/medqueue-branch-check.service /etc/systemd/system/
sudo install -m 644 deploy/linux/medqueue-branch-check.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start --no-block medqueue-branch-check.service
sudo systemctl enable --now medqueue-branch-check.timer
```

Inspect the latest result and schedule:

```bash
cat ~/.local/state/medqueue-branch-check/status.json
systemctl list-timers medqueue-branch-check.timer
journalctl -u medqueue-branch-check.service --since today
```

`update_available` compares GitHub's tip to the server checkout's HEAD; use
`deployed_commit` and `deployment_status` to identify successful deployments.
`remote_changed` compares the remote tip to the preceding successful check.
The first deployment establishes the deployed baseline, even if the checkout
already matches GitHub. A failed release retries after ten minutes; a different
remote commit can trigger immediately. Polling resumes one minute after a run
finishes, so only one deployment runs at a time. A 45-minute service timeout
bounds the complete operation. Failure to query Git records `status: error`
and preserves previous commit information, which must then be treated as stale.
Git errors are summarized rather than printing potentially credential-bearing
URLs. State files are private to the service account and replaced atomically;
an advisory lock prevents overlapping runs.

The root portal's System Status page reads deployment information through the API.
The stock service and PM2 run as the same account, so the API can read the default
private `status.json`. If the checker uses a custom `--state-dir`, set
`MONITORING_DEPLOYMENT_STATUS_FILE` to its `status.json` path in the API environment
and grant read access only to the API service account. If the checkout differs
from `~/medqueue-repo`, set `MONITORING_DEPLOYMENT_REPO` to the checkout's path
so the API can read the target commit's release version. The API exposes release
versions, short commit IDs, and state to authenticated root users. The running
version comes from the API artifact and follows that artifact during rollback.

### Backups, environment protection, and recovery

Every run creates a private, timestamped directory under
`/home/naviciroel/medqueue-backup/release-<time>-<commit>`. All deployment backups
stay under `~/medqueue-backup`; there is no automatic backup deletion. The
directory contains environment-file copies from live API/web and source
workspaces, the previous application runtime, a custom-format PostgreSQL dump,
and a private deployment log. Existing standalone environment backups under
`~/medqueue-backup/env-<time>` remain available.

Environment copies are verified before preparation. Runtime and database
backups must finish before stopping PM2, applying migrations, or replacing live
files. `pg_restore --list` checks that the dump is readable; this does not prove
a complete restore. Schedule separate recovery drills and retain the clinical
encryption key securely, since restoring encrypted records requires that key.
Monitor disk usage and manage backup retention explicitly.

The checkout must be clean and on `develop`. Pulls are fast-forward only and
pinned to the observed commit. A release that deletes a tracked API/web `.env*`
file is rejected. File deployment and rollback exclude `.env` and `.env.*`
at every level, keep API `dist/data` intact, and never replace the live API's
`secrets` or `src/public` directories. Live environment contents are checked
again before activation. If an environment file is missing, it is copied back
from the same run's environment backup with private permissions and verified
against that backup. This recovery runs before activation, during rollback,
and when deployment preparation exits with an error. Existing files are never
overwritten by recovery; an unexpected live content change stops activation
for inspection. Release generation can recreate ignored generated
artifacts under the checkout's `production` directory; this directory must
never be used to store host secrets.

After backups, both processes stop briefly for migrations and activation.
Migration errors leave the services stopped for operator recovery, because
partially applied schema changes cannot safely be reversed by copying files.
Successful migrations remain applied if later activation fails; only the prior
application files are restored. Use backward-compatible migrations, and inspect
the retained database dump before any manual database recovery. Seeds and
clinical encryption backfills are never run by the deployment service.

Success requires a healthy API response and both `medqueue-api` and
`medqueue-expiry-worker` online, followed by `pm2 save`. Nginx continues serving
from `/var/www/medqueue/web`; web files are readable by its worker account.
Existing web lint failures are not a deployment gate; API/web unit tests and
the actual release build must succeed before live changes.

Run focused checks with `python3 deploy/linux/test_check_branch.py` and
`python3 deploy/linux/test_deploy.py`. To disable future polling, run
`sudo systemctl disable --now medqueue-branch-check.timer`; an already running
deployment continues. Monitor manually with the status JSON and journal; no
outbound notifications are sent.

## PostgreSQL LAN access

The production PostgreSQL 16 cluster is reachable at `192.168.0.197:5432` on
`192.168.0.0/24`. Configure a database client with these separate fields:

| Field    | Value                                       |
| -------- | ------------------------------------------- |
| Host     | `192.168.0.197`                             |
| Port     | `5432`                                      |
| Database | `medqueue-prod`                             |
| Username | Your existing authorized PostgreSQL account |
| Password | That account's existing password            |
| SSL mode | `require`                                   |

Use a database role appropriate to the operation. SSH accounts and database
accounts have separate authentication. Passwords stay in the operator's secret
store; do not add connection strings or passwords to this repository.

The current server certificate is self-signed. SSL mode `require` encrypts the
connection without verifying server identity. For verified identity, provision a
trusted certificate matching the connection hostname and configure the client
with its CA and `verify-full`.

The existing server settings in
`/etc/postgresql/16/main/conf.d/medqueue-lan.conf` retain loopback access for the
API and bind the specific LAN address:

```conf
listen_addresses = 'localhost,192.168.0.197'
password_encryption = 'scram-sha-256'
ssl = on
```

The existing LAN authentication rule in `/etc/postgresql/16/main/pg_hba.conf` is:

```conf
hostssl all all 192.168.0.0/24 scram-sha-256
```

This permits password-authenticated TLS connections from the subnet, subject to
each role's database privileges. Other remote addresses and unencrypted LAN
connections have no matching rule. UFW is currently inactive; PostgreSQL's
authentication rules enforce this boundary. If enabling a host firewall, retain
SSH access and limit TCP 5432 to the approved subnet. Do not forward the database
port through the router or public tunnel.

### Wait for the LAN before starting PostgreSQL

A configured LAN listener may be unavailable after boot when PostgreSQL starts
before its address exists. Install the provided cluster-specific systemd drop-in:

```bash
sudo install -d -m 755 /etc/systemd/system/postgresql@16-main.service.d
sudo install -m 644 deploy/linux/postgresql-network.conf /etc/systemd/system/postgresql@16-main.service.d/medqueue-network.conf
sudo systemctl daemon-reload
sudo systemctl restart postgresql@16-main
```

The restart briefly interrupts database connections. Ensure the network manager's
wait-online service is enabled and tracks the LAN interface; this host uses
`systemd-networkd-wait-online.service`. Keep the server address reserved in DHCP
or configured statically. A changed address requires updating both the listener
and client settings.

Verify `systemctl is-active postgresql@16-main`, check `ss -ltn` for the LAN
listener, and perform a TLS connection and authenticated `SELECT 1` from an
authorized LAN client. Check the API's `/api/health` endpoint afterward. Never
print credentials or query patient records for this connectivity check.

On 2026-11-03, restarting the cluster restored its missing LAN listener. A TLS 1.3
handshake from the Windows workstation, an authenticated read-only query through
the server's LAN address, valid HBA rules, and API health were verified. The
startup dependency was installed; boot behavior has not been tested by rebooting
the production server.

To undo only the startup dependency, remove the installed
`medqueue-network.conf` drop-in and run `sudo systemctl daemon-reload`. This does
not disable LAN access. To disable LAN access separately, remove the LAN HBA rule,
restore `listen_addresses = 'localhost'`, and restart the cluster.

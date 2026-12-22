# Let's Talk deployment configuration

Existing `messenger` database, volume and Kubernetes resource names are retained
so upgrades keep using existing data.

| Setup                                     | Copy template to                               | Compose file             |
| ----------------------------------------- | ---------------------------------------------- | ------------------------ |
| Two local backends and Windows PostgreSQL | `.env.example` to `.env`                       | `compose.yml`            |
| Development with container PostgreSQL     | `.env.dev.example` to `.env`                   | `compose.dev.yaml`       |
| One backend and Windows PostgreSQL        | `.env.windows.example` to `.env.windows`       | `compose.windows.yml`    |
| Production                                | `.env.production.example` to `.env.production` | `compose.production.yml` |
| Local Kubernetes                          | `k8s/.env.example` to `k8s/.env`               | Follow `k8s/README.md`   |

Pass `--env-file` when using a file other than `.env`. Replace credential
placeholders before startup. Editing database credentials does not change a
password in an existing PostgreSQL volume. Never commit real environment files.

For the first administrator, supply `BOOTSTRAP_USERNAME`, `BOOTSTRAP_PASSWORD`
(at least 8 characters, an uppercase letter, a digit and a symbol, with no dots or spaces) and `BOOTSTRAP_EMAIL`. Remove the bootstrap password
after provisioning. Existing passwords are preserved. Local profiles use servlet
sessions without Redis; production and the two-backend cluster use shared Redis.

## Nginx and HTTPS

Both Nginx files use the same template. The container substitutes only
`BACKEND_SERVERS`, `PUBLIC_SCHEME` and `UPLOAD_MAX_BODY_SIZE`. Kubernetes supplies
its Service address through the ConfigMap; local Compose supplies both backends.

Production Compose binds `127.0.0.1:8080` by default. Put a trusted HTTPS proxy
in front of it, set `PUBLIC_ORIGIN` to the exact browser origin, and use
`PUBLIC_SCHEME=https`. If an external ingress needs access, change
`PUBLIC_BIND_ADDRESS` and restrict the port to that ingress. Production session
cookies remain Secure. CI uses HTTP for isolated startup checks.

Nginx replaces incoming forwarding headers. Behind an ingress, configure Nginx
real-IP handling to trust only that ingress; otherwise clients share its address
for rate limiting. Set backend `TRUSTED_PROXY_PATTERN` to match its frontend proxy
peers only. Adjust the Kubernetes example to the actual pod network.

The Kubernetes base is for local port-forward testing. External deployments need
HTTPS ingress, the public `FRONTEND_ORIGIN`, `PUBLIC_SCHEME=https`,
`SERVER_SERVLET_SESSION_COOKIE_SECURE=true`, authenticated Redis and suitable
shared file storage.

## Uploads and verification

Keep `UPLOAD_MAX_BODY_SIZE` at least as large as `FILE_MAX_REQUEST_SIZE`, with
multipart overhead above five `FILE_MAX_SIZE` uploads. Defaults are 26m at Nginx,
26MB per request, 5MB per file, 1GB per user daily and 30 days retention.
Video uploads and forwarding are disabled. All replicas must mount the same file storage.

Regular chat views show messages sent within the last 30 days. Older messages
remain in PostgreSQL. Unsend hides the message body from chat and retains the
stored body. Attachment expiry removes file bytes from the volume and preserves
the PostgreSQL metadata row, including its deletion timestamp.

Investigation access is off for every account by default. An authorized database
operator can grant it to a named administrator with
`UPDATE app_users SET investigator = TRUE WHERE username = 'approved_username' AND administrator = TRUE;`.
Use a verified administrator account with a trusted current password. The user
must sign out and sign in through Administrator sign-in again after the grant.
To revoke access, set `investigator = FALSE` for that account. The next request
is denied even if the user is still signed in. Investigator password recovery
requires the operator or an authenticated self-service password change.

The Investigations tab opens a read-only case for one subject and an inclusive
UTC date range. The case stores the reference and reason in PostgreSQL. Access
appears in the administration audit with the internal case ID as its link to
the case record. Older group membership periods are preserved when users rejoin
after this update. Periods overwritten by rejoins before the update cannot be
reconstructed. The subject's retained sent messages are still available for
review in those conversations.

Configure `MAIL_*` settings when email delivery is used. Configure browser push
only when all `PUSH_*` values are available. Never put secrets in `VITE_*` values.

```powershell
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml up --build -d --wait
docker compose --env-file .env.production -f compose.production.yml exec -T frontend nginx -t
kubectl kustomize k8s
```

CI starts the production stack, validates Nginx, checks frontend/API readiness
and runs vulnerability scans. Validate backups, restores and monitoring before
launch. The previously identified public password-reset ownership flaw remains
a separate application launch blocker.

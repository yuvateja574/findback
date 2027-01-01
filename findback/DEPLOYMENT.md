# FindBack — protected project-review deployment

This update keeps the React + Node.js + MySQL application and all current features.
Local development is unchanged unless you enable the new settings.

## 1. Apply this update

Extract the ZIP into a temporary folder, then copy its contents into your existing
FindBack project folder containing package.json. Merge server, src, database and
tests folders, and replace updated files. Do not overwrite or share your existing .env.

In a PowerShell terminal inside that project folder:

```powershell
npm.cmd install
npm.cmd test
npm.cmd run build
npm.cmd start
```

Open http://127.0.0.1:5001/ (or the PORT in your local .env).
Stop the old backend first if the port is occupied.
If your existing local schema predates the phone update, run database/upgrade_phone.sql
on your local FindBack database as before.

## 2. Share the source, not secrets

Review git status and make sure .env and real student details or database exports
are not included. If real secrets were previously committed, rotate them and have
your repository administrator remove the sensitive history before publishing.

```powershell
git add -- server/config.js server/review-auth.js server/app.js server/index.js src/api.js database/review.sql tests/review-auth.test.js .env.review.example .gitignore DEPLOYMENT.md
git status
git commit -m "Prepare FindBack for protected project review"
git push
```

## 3. Hosting setup (for a school-managed/approved server)

Ask your administrator to provision a **new, dedicated demo MySQL 8+ database**
with TLS and a dedicated non-root user limited to that database.
Do not export or migrate real student reports, photos or phone numbers.

Configure the application service:
- Project directory: the directory that contains package.json (often findback).
- Node.js: compatible supported Node version for Vite 7 (Node 22.12+ or Node 24).
- Install/build command: npm ci --include=dev && npm run build
- Start command: npm start
- App port: PORT environment variable supplied by your host.
- Health-check path: /healthz (generic process availability; no records).
- Expose the single Node service through a trusted **HTTPS-only** reverse proxy.
  The Node service itself is HTTP. The administrator must configure and verify the
  TLS termination and restrict direct access to the app's internal HTTP port.
  Do not make an unencrypted HTTP endpoint accessible to reviewers.

Set the following in the hosting service's private environment configuration,
not in your Git repository. See .env.review.example.

| Variable | Purpose |
| --- | --- |
| REVIEW_MODE=true | Requires shared review credentials |
| APP_HOST=0.0.0.0 | Listen on the host's service interface |
| REVIEW_USERNAME | A demo reviewer username |
| REVIEW_PASSWORD | A unique randomly generated password, at least 20 characters |
| DB_HOST | Database hostname matching the TLS certificate |
| DB_PORT | Database port |
| DB_USER | Dedicated demo database account |
| DB_PASSWORD | Its password |
| DB_NAME | New demo database (e.g. findback_review, not findback) |
| DB_TLS=true | Verify remote database certificate and identity |
| DB_SSL_CA | Optional trusted CA certificate PEM provided by database administrator |
| DB_INIT=true | Create the schema and seed fictional reports in the selected database |

The database must already exist. On the first start, DB_INIT=true creates
tables and sample records in that database without creating or selecting any
other database. Once initialized, set DB_INIT=false so deleted samples do
not return on later restarts. The runtime user can then have only necessary
CRUD privileges rather than schema-creation permissions.

This is a **private demonstration**, not a production campus lost-and-found system.
The shared browser username/password protects the UI, API and photos, but reviewers
can all make changes and there are no individual accounts, roles or audit history.
Use only fictional data and dummy numbers. Do not reuse any personal password.
Keep the credentials private and use the host's authentication rate limiting.
Never disable certificate verification or open MySQL to the public internet.
An actual campus rollout requires approved privacy protections, individual user
authentication, authorization, moderation, and secure contact exchange.

## 4. Verify the review service

Visit the HTTPS address. The browser should ask for the shared review login.
With no credentials, the app, API and photos must respond with 401.
After authentication, use fictional reports to test create, edit, match, claim
review and returned status. Refresh to verify persistent MySQL storage.
A normal health check at /healthz returns only generic process status.

## Verification of this update

The React production build and 15 automated tests passed. The API tests use a
mock database. Cloud hosting, the reviewer HTTPS proxy and a live remote MySQL
connection still require verification with your administrator.

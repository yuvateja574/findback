# Deploy FindBack with Vercel (browser-only guide)

This is a full source copy of FindBack. It preserves React, Node.js/Express,
MySQL, lost/found reports, phone fields, photos, matching and claim review.
The original desktop project is not required to deploy this copy.

## 1. Upload the source to GitHub

Extract the ZIP in Windows File Explorer. Create a new private repository
named findback-vercel in your own GitHub account (initialize it with a README
so you can use the Add file menu). In that repository choose Add file >
Upload files. Open the extracted findback-vercel folder on your computer,
select its CONTENTS (including folders), and drag them to the GitHub upload
page. Commit them. Your repository's top level should contain package.json,
vercel.json, scripts/, src/, server/, and database/. Do not upload the ZIP
itself and do not upload any .env file containing real settings.
The supplied example files only contain placeholders.

## 2. Prepare the external MySQL database

Vercel does not run a persistent MySQL database for this project.
Use a separately provisioned MySQL 8+ demo database approved by your college.
Your database administrator must supply a database reachable from Vercel with
TLS, a valid server certificate and a dedicated non-root database account.
Use a new database (not your local database and not named findback); choose
findback_review or the database assigned by your provider. Ask the administrator
to run database/review.sql against that database, or import it using a
provider's approved SQL browser/Workbench interface.

The script creates items and claims tables and fictional sample reports.
It does not create or change any other database. Run it only in the demo
database. Do not import live campus records or use real contact information.

## 3. Import into Vercel

In your Vercel dashboard, select New Project and import your own
findback-vercel GitHub repository. Select the free Hobby tier if applicable,
and do not upgrade or enter payment information just for the demo.
If your repository root contains package.json and vercel.json, leave Root
Directory at the repository root. If these are in an inner folder, select that
folder instead. Use the Other framework preset; the vercel.json configuration
runs the custom build script, which emits Vercel Build Output API v3.
Leave Output Directory at its default; the custom builder creates
.vercel/output/ itself. Do not override it to dist.
Supported runtime: Node.js 22.x (or 24.x for building).

## 4. Environment variables

Add these values in the Vercel dashboard's Environment Variables section.
Never paste real credentials into GitHub, screenshots or chat.

| Key | Value |
| --- | --- |
| DB_HOST | The remote MySQL certificate hostname |
| DB_PORT | Provider's MySQL port (usually 3306) |
| DB_USER | Dedicated demo database account, not root |
| DB_PASSWORD | Demo database account password |
| DB_NAME | Dedicated demo database name (not findback) |
| DB_SSL_CA | Optional trusted database CA PEM, if the provider requires a custom CA |
| REVIEW_USERNAME | An allowed demo username, e.g. reviewer |
| REVIEW_PASSWORD | A unique random password of at least 20 characters |

The hosted API always enforces verified TLS for MySQL and review authorization.
Never disable certificate checks or expose your laptop's local MySQL.
The DB password must never be a VITE_ environment variable.
Only the demo reviewer needs the review username/password; database credentials
stay on the backend. Use the platform's rate limiting if available.

## 5. Deploy and test

Click Deploy once the external database and environment variables are ready.
Open the generated HTTPS URL, sign in using the review credentials, and create
a fictional lost report and fictional found report. Check matching, claim
approval, return status, photos and persistence after refresh. Sign out and
confirm that reports and photos cannot be accessed without authentication.

The visible sign-in page is public, but the API and photos require authorization.
Review access is a shared demo credential, not separate student/admin accounts;
the session cookie is secure, HTTP-only and expires in four hours.
Sign-out removes the browser's cookie; it does not revoke previously copied
session tokens. Change the review password to invalidate all existing sessions.
This demo is not suitable for a real campus rollout without individual accounts,
role-based control, moderation, privacy protections and an approved way to share
contact details. Use fictional/demo data only.

## Verification

17 automated tests passed. React and the Vercel Build Output API output built
successfully. The packaged Node handler was smoke-tested for missing config,
rewritten paths, session login, and unauthorized requests. API tests use a
mock database. The live remote MySQL connection and deployment on Vercel
remain to be tested after database provisioning and project import.

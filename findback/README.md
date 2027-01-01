# FindBack — Smart Campus Lost & Found System

A complete local full-stack project for a college project review.

**React** (frontend) · **Node.js + Express** (backend) · **MySQL** (database)

FindBack turns lost and found item reports into suggested pairs using an explainable matching algorithm. A campus desk can review an ownership detail and record the item's return. The application uses real MySQL in normal operation; the in-memory database exists only inside automated tests.

## Features

- Create lost and found reports with item name, category, color, campus location, date and description.
- Add an optional reporter phone number (10 digits, or +91 plus 10 digits) to either report type. It is stored as text in MySQL and displayed in View details. Use fictional numbers in this local, unauthenticated demo.
- Upload JPEG, PNG or WebP item photos, up to 2 MB. Image bytes are stored in MySQL.
- Search and filter reports by report type, category, status and text.
- Edit and delete unclaimed reports without claim history.
- Discover automatically ranked, rule-based matches.
- View the individual scoring factors and submit an ownership claim.
- Approve/reject pending claims at a local demo campus desk and mark approved items returned.
- Dashboard counters and recent activity.
- Responsive interface. No paid services or AI API key needed.
- Ten fictional sample reports, with no real names, contact details or actual ID card photos.

**Scope:** This is a local project-review demonstration. It does not implement authentication, user accounts or real role-based authorization. Do not expose it on the public internet or use it to collect real personal information. The phone field is not access-controlled; use only fictional numbers for the review. The claim-review screen simulates a campus staff workflow. The rule score does not prove ownership.

## 1. Install and configure on Windows

Required software: Node.js 20.19+ or 22.12+ (Node 24 is supported), MySQL Server 8.0+, MySQL Workbench and VS Code.

### Step A — Extract and open the correct folder

Extract the ZIP. Open the **findback** folder containing package.json in VS Code. The ZIP has a nested findback folder; if you are in its parent directory, run:

```powershell
cd .\findback
Get-ChildItem -Force
```

You should see package.json, .env.example, database, server and src. This is a new project. Do not delete or overwrite CourseHub.

### Step B — Create the database

1. Start MySQL Server and open MySQL Workbench.
2. Connect to your local MySQL instance.
3. Open File > Open SQL Script, then choose `findback/database/setup.sql`.
4. Execute the complete script (no text selected).
5. Refresh Schemas. A new schema called **findback** appears, containing **items** and **claims**.

The script creates a separate database and does not alter coursehub. Run it once to create the sample data. Rerunning it can recreate deleted demo records.

Check the database:

```sql
USE findback;
SHOW TABLES;
SELECT item_id, report_type, title, category, color, location, status
FROM items;
SELECT * FROM claims;
```

On a fresh setup there are 10 open reports: 5 lost, 5 found, and 0 claims. There are three eligible suggested pairs.

### Existing FindBack installation — phone field upgrade

If you already installed the original project, stop both terminals, apply the phone-update archive over the inner findback folder, then run **database/upgrade_phone.sql** in MySQL Workbench. This adds a nullable column without deleting or replacing any reports, claims, photos or settings. Restart the same backend and frontend commands. No dependency changes are needed. Old records show "Not provided"; an eligible open report can be edited to add a number.

### Step C — Install npm dependencies and configure the MySQL connection

PowerShell from the correct findback folder:

```powershell
npm.cmd install
Copy-Item .env.example .env
notepad .env
```

Update your local credentials:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_actual_mysql_password
DB_NAME=findback
PORT=5001
```

Use the credentials you already use for MySQL Workbench. Do not share your password. If it includes a hash (#), enclose the password in double quotes. Leave DB_PASSWORD blank only if your account has no password. Save and close Notepad.

Do not run Copy-Item .env.example .env again after setting your credentials, because it may overwrite your settings.

### Step D — Start Node.js (terminal 1)

```powershell
npm.cmd run server
```

Expected output:

```text
FindBack API: http://127.0.0.1:5001/api/health
MySQL connection successful.
```

Open http://127.0.0.1:5001/api/health and verify:
```json
{"status":"ok","database":"connected"}
```

Keep the backend terminal running.

### Step E — Start React (terminal 2)

Open a second terminal inside the same findback folder. Run:

```powershell
npm.cmd run dev
```

Open **http://127.0.0.1:5175/** in Chrome. Keep both terminals running.

FindBack uses frontend port 5175 and backend port 5001 by default, avoiding the typical CourseHub ports 5173/5174 and 5000.

If port 5175 is busy, use:

```powershell
npm.cmd run dev -- --port 5176
```

Open http://127.0.0.1:5176/ instead. No backend changes are needed.

### Optional production build

Stop the development terminals, then run:

```powershell
npm.cmd run build
npm.cmd start
```

The Express server serves the compiled frontend and API from http://127.0.0.1:5001/.

## 2. Matching algorithm

The server only compares open lost reports with open found reports in the same category. The found date must be on or after the lost date and within 30 days.

| Factor | Maximum points |
| --- | ---: |
| Same category (required) | 40 |
| Same color | 25 |
| Same predefined campus location | 20 |
| Found 0–7 days later | 15 |
| Found 8–14 days later | 5 instead of 15 |
| Found 15–30 days later | 0 date points |

A pair with a total of at least 60 points becomes a suggestion. Higher scores are ranked first. Pairs that already have a claim are excluded from suggestions. A matching score of 100 means all the selected rules achieve their maximum points; it is not a measured probability of ownership.

Example: black electronics reported lost at the library, then matching black electronics found at the library the following day: 40 + 25 + 20 + 15 = 100 points.

## 3. Database design

```text
ITEMS (one lost item)  1 ---- N  CLAIMS  N ---- 1  ITEMS (one found item)

items.item_id PK                     claims.claim_id PK
items.report_type                    claims.lost_item_id FK
items.title                          claims.found_item_id FK
items.category                       claims.proof_note
items.color                          claims.match_score
items.location                       claims.status
items.event_date                     claims.created_at
items.description                    claims.resolved_at
items.phone_number
items.status
items.photo_mime
items.photo_data
items.created_at
```

The claims table references the items table twice: one lost report and one found report. The API verifies the report types and uses MySQL transactions to update both reports together.

A unique lost/found pair prevents duplicate claims. Reports with a claim history cannot be edited or deleted, preserving the review record.

## 4. REST API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | /api/health | Check MySQL connection |
| GET | /api/items | List reports |
| GET | /api/items/:id/photo | Get saved image |
| POST | /api/items | Create multipart report |
| PUT | /api/items/:id | Edit multipart report |
| DELETE | /api/items/:id | Remove open unclaimed report |
| GET | /api/matches | Calculate ranked suggestions |
| GET | /api/claims | List claims |
| POST | /api/claims | Submit claim with identifying detail |
| PATCH | /api/claims/:id | Approve, reject or return a claim |

## 5. Project review demo (3–5 minutes)

1. Open the Overview and explain the counters.
2. Show existing lost and found reports.
3. Show Smart matches. The sample black calculator pair should score 100.
4. Open its score breakdown, then submit a demo claim with a fictional identifying detail.
5. In Claim review, approve the claim **only for the simulated demo** after explaining manual verification.
6. Click Mark returned. Explain that the two reports and the claim status update together.
7. Create your own lost and found reports using a fictional item, identical category/color/location and nearby dates. Optionally upload a non-sensitive item photograph.
8. Show the new matching suggestion and demonstrate search/edit operations.
9. Open MySQL Workbench and run:

```sql
USE findback;
SELECT report_type, title, status, category, location FROM items;
SELECT c.claim_id, l.title AS lost_item, f.title AS found_item,
       c.match_score, c.status
FROM claims c
JOIN items l ON c.lost_item_id = l.item_id
JOIN items f ON c.found_item_id = f.item_id;
```

Refresh the browser to show the data is stored in MySQL, not just in the UI.

## 6. Folder structure

```text
findback/
  database/setup.sql
  server/index.js       MySQL pool and local server
  server/app.js         Express application and error handling
  server/api.js         API routes, SQL, uploads, claim transactions
  server/rules.js       Matching algorithm, validation
  src/App.jsx           React interface, dashboard, forms and review
  src/api.js            HTTP API helper
  src/styles.css        Responsive styling
  tests/                Automated tests and mock database
  .env.example          MySQL configuration template
  package.json
  package-lock.json
  vite.config.js
  README.md
```

## 7. Viva questions

- **What problem does FindBack solve?** It collects lost and found reports and helps identify matching belongings on campus.
- **Why use React?** It builds reusable components and updates the interface when records change.
- **Why Node.js and Express?** They process API requests, run validation and communicate with MySQL.
- **Why MySQL?** It stores reports and claims permanently in relational tables.
- **What is the matching algorithm?** A weighted rule score based on category, color, location and date. It suggests similar pairs, but cannot prove identity or ownership.
- **How does photo upload work?** Multer reads multipart form data, the server checks size and image type, and MySQL stores the bytes and MIME type.
- **What is a foreign key?** A field referencing a valid row in another table.
- **Why are there two foreign keys in claims?** The lost and found reports are different rows in the same items table.
- **What is a transaction?** A group of SQL operations that commit together or roll back together if one fails.
- **How do you prevent duplicates?** A unique constraint on the lost/found pair prevents duplicate claims.
- **How is SQL injection reduced?** User values are passed as SQL parameters rather than concatenated into query strings.
- **What improvements could be added?** Authentication, real campus desk roles, authorized photo access, moderation and secure hosting.

## 8. Troubleshooting and testing

- ENOENT / package.json missing: enter the nested findback folder and run npm commands there.
- PowerShell npm script policy error: use npm.cmd, not npm.
- MySQL access denied: correct .env username/password and restart backend.
- Unknown database: run setup.sql in Workbench.
- API cannot load: keep both terminals running and verify /api/health.
- Port occupied: use another frontend port. If backend port 5001 is busy, change PORT in .env and restart both servers.
- Claims won't approve: both reports must still be open. A returned claim cannot be approved again.
- Cannot delete a report with claim history: this is intentional to preserve referential integrity.

Run `npm.cmd test` for the automated rule and HTTP API tests, which use a mock MySQL interface. Run `npm.cmd run build` to compile the application. A live MySQL server on your laptop is needed to verify the real database schema and persistence.

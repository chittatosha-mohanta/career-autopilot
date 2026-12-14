# Career Autopilot

The React shell links to eight independently owned features. FastAPI registers their HTTP routers and serves `GET /health`. The worker declares browser operation interfaces. The MV3 extension can check its connection on supported job sites.

## Local setup

Use Python 3.11+ and Node 22.12+. From the repository root run:

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r backend/requirements.txt -r worker/requirements.txt
cp backend/.env.example backend/.env
docker compose up -d
(cd frontend && npm ci && npm run build)
(cd backend && pytest && uvicorn app.main:app --reload)
```

Run `npm run dev` in `frontend/` for the UI. Load `extension/` as an unpacked Chrome extension.

## Install the pre-push hook

```sh
cp scripts/hooks/pre-push .git/hooks/pre-push && chmod +x .git/hooks/pre-push
```

Activate the virtual environment before pushing. Use branches such as `feat/profile-vault`.

## Protect main on GitHub

Before accepting contributions, replace every `@REPOSITORY-OWNER` in .github/CODEOWNERS with the repository owner's GitHub login (for an organization, designate an individual with write access). Keep a single individual on each core rule. Assign module owners using the commented examples.

Require pull requests, code owner review, dismissal of stale approvals, and the **Tree guard** status check on main. Disable bypasses, direct pushes, force pushes and branch deletion. Protect the workflow itself with a repository ruleset requiring the trusted workflow where available. Re-run the tree job after owner approval. Enable dependency graph and dependency review for this repository and configure a Gitleaks license if required by your organization.

## Module ownership

| Frontend folder | Backend service | Developer |
| --- | --- | --- |
| 00_billing_quota | s0_quota_gatekeeper | Unassigned |
| 01_profile_vault | s1_profile_parser | Unassigned |
| 02_resume_tailor | s2_resume_generator | Unassigned |
| 03_job_radar | s3_match_scorer | Unassigned |
| 04_auto_apply | s4_daily_scheduler | Unassigned |
| 06_recruiter_outreach | s6_outreach_finder | Unassigned |
| 07_tracker_analytics | s7_analytics_engine | Unassigned |
| 08_interview_prep | s8_interview_briefer | Unassigned |

## Firebase student profiles

1. Register a Web app in your Firebase project. Enable Email/Password under Authentication and create the default Cloud Firestore database in production mode.
2. Copy `frontend/.env.example` to `frontend/.env.local` and enter the four values from the Web app configuration. Include the same Vite variables when building the frontend for deployment.
3. Review `firestore.rules`. For a new dedicated project, publish these rules from the Firestore Rules tab or run `npx firebase-tools deploy --only firestore:rules --project YOUR_PROJECT_ID` after signing in to the CLI. For a shared project, merge the studentProfiles rule with the existing rules before publishing.
4. Restart Vite with `npm run dev` in `frontend/`. Configure Atlas as described below before testing Save profile. Firebase supplies the UID and Firestore supplies legacy profiles.

Development with all Firebase values blank uses the existing local FastAPI profile service. Production frontend builds require Firebase. Existing SQLite students and photos stay local until explicitly migrated.

For Google sign-up and sign-in, enable the Google provider in Firebase Authentication and select a project support email. Under Authentication settings, add the development and deployed hostnames to Authorized domains (for example, localhost and your Vercel production hostname). Both buttons use the same Firebase identity and private profile document.

## Student records in Excel

From the repository root, run the following on the administrator's computer with Node 22+ and Google Application Default Credentials for project `autoapply-b7e96`. An administrator with Firestore read and Firebase Authentication user-list access can sign in with `gcloud auth application-default login`, or point `GOOGLE_APPLICATION_CREDENTIALS` at an authorized credentials file kept outside the repository.

```sh
cd scripts/student-export
npm ci
npm start -- --watch
```

The exporter refreshes `exports/students.xlsx` in the repository root every minute while running. Use `npm start` for a single snapshot. Students includes registered accounts before profile completion. Education, Experience, and Projects use the same permanent student ID for each student's detail rows. A refresh replaces the generated workbook, so save any manual Excel edits in a separate copy.

## MongoDB Atlas profile storage

The Firebase-configured student app sends Save profile to the same-origin Node function in frontend/api/student-profile.mjs. It verifies the Firebase ID token and updates one Atlas document per Firebase UID. Older Firestore profiles remain readable and move into Atlas on their next save.

In Atlas create a database user with read/write access to the career_autopilot database, allow the API host's outbound IP through Atlas Network Access, and copy the driver's connection string. Set MONGODB_URI in frontend/.env.local for development and in Vercel's server environment for deployment. Keep the URI server-only. Use the existing VITE_FIREBASE_PROJECT_ID and optionally set MONGODB_DB to override career_autopilot. Restart Vite or redeploy Vercel after configuration. The Vercel project root is frontend. Supply the same MONGODB_URI and MONGODB_DB to the Excel exporter process (a read-only Atlas user suffices there).

### Student IDs

Each Firebase account receives a permanent student ID (for example, CA-7M2K-9R4T) when it first opens the Atlas-connected profile. Find it under the student's name or search the studentProfiles collection by studentId. The same ID links all four Excel sheets. To assign IDs to pre-existing accounts before their next login, run `npm start -- --assign-ids` in `scripts/student-export` with the exporter credentials and Atlas write access.

## Deploy the branch

Import the GitHub repository into Vercel with **frontend** as the root directory. The included vercel.json configures the Vite build. Vercel serves the Atlas profile function at /api/student-profile in the same project. Set all four Firebase Web variables from frontend/.env.example plus the server-only MONGODB_URI in the Preview environment for this branch and in Production for release. Set MONGODB_DB if using a different database name. Redeploy after changing environment variables and authorize the deployment hostname in Firebase Authentication.

For the standalone FastAPI service, build with `docker build -t career-autopilot-api backend` from the repository root. Run with `docker run --env-file backend/.env -p 8000:8000 career-autopilot-api` after setting DATABASE_URL to a PostgreSQL address reachable from the container. On a container host, use backend as its build context, supply DATABASE_URL in the service environment and set SECURE_COOKIES=true behind HTTPS. Check /health after deployment.

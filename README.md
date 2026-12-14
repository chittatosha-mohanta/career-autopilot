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

"""Verify the repository layout from its root."""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

CANONICAL = frozenset(
    """
.github/CODEOWNERS
.github/pull_request_template.md
.github/workflows/dependency-review.yml
.github/workflows/lint-and-build.yml
.github/workflows/secret-scan.yml
.github/workflows/test-suite.yml
.github/workflows/tree-guard.yml
.gitignore
README.md
backend/.env.example
backend/app/__init__.py
backend/app/config.py
backend/app/database.py
backend/app/main.py
backend/app/models.py
backend/app/routers/__init__.py
backend/app/routers/applications.py
backend/app/routers/interview_prep.py
backend/app/routers/jobs.py
backend/app/routers/outreach.py
backend/app/routers/profile.py
backend/app/routers/quota.py
backend/app/services/__init__.py
backend/app/services/s0_quota_gatekeeper.py
backend/app/services/s1_profile_parser.py
backend/app/services/s2_resume_generator.py
backend/app/services/s3_match_scorer.py
backend/app/services/s4_daily_scheduler.py
backend/app/services/s6_outreach_finder.py
backend/app/services/s7_analytics_engine.py
backend/app/services/s8_interview_briefer.py
backend/pytest.ini
backend/requirements.txt
backend/tests/test_health.py
docker-compose.yml
eslint.config.mjs
extension/content_script.js
extension/manifest.json
extension/popup.html
extension/popup.js
frontend/index.html
frontend/package-lock.json
frontend/package.json
frontend/src/App.jsx
frontend/src/core/apiClient.js
frontend/src/core/authContext.jsx
frontend/src/main.jsx
frontend/src/modules/00_billing_quota/index.js
frontend/src/modules/01_profile_vault/index.js
frontend/src/modules/02_resume_tailor/index.js
frontend/src/modules/03_job_radar/index.js
frontend/src/modules/04_auto_apply/index.js
frontend/src/modules/06_recruiter_outreach/index.js
frontend/src/modules/07_tracker_analytics/index.js
frontend/src/modules/08_interview_prep/index.js
frontend/src/style.css
frontend/vite.config.js
scripts/hooks/pre-push
scripts/verify_tree.py
worker/browser_session/.gitkeep
worker/executor.py
worker/form_mapper.py
worker/requirements.txt
worker/scraper.py
""".splitlines()[1:]
)


def fail(message):
    print(message, file=sys.stderr)
    raise SystemExit(1)


def git(*args):
    return os.fsdecode(subprocess.check_output(["git", *args]))


def check_tracked():
    for name in git("ls-files", "-z").split("\0"):
        leaf = Path(name).name
        if leaf != ".env.example" and (leaf == ".env" or leaf.startswith(".env.")):
            fail(f"Remove tracked environment file: {name!r}")
        if (
            name.startswith("worker/browser_session/")
            and name != "worker/browser_session/.gitkeep"
        ):
            fail(f"Remove tracked browser profile: {name!r}")
        if name == "worker/browser_session/.gitkeep" and Path(name).stat().st_size > 1:
            fail(f"Keep browser session placeholder empty: {name!r}")


def protected_rule(name):
    for prefix in (".github/workflows/", "scripts/"):
        if name.startswith(prefix):
            return "/" + prefix
    if name in {
        ".github/CODEOWNERS",
        "backend/app/main.py",
        "backend/app/database.py",
        "backend/app/models.py",
    }:
        return "/" + name


def verify_reviews(changed):
    policy = git("show", "origin/main:.github/CODEOWNERS")
    rules = {}
    for line in policy.splitlines():
        fields = line.partition("#")[0].split()
        if len(fields) == 2:
            rules[fields[0]] = fields[1]
    head = git("rev-parse", "HEAD").strip()
    repo = os.environ["GITHUB_REPOSITORY"]
    pr = os.environ["PR_NUMBER"]
    endpoint = f"repos/{repo}/pulls/{pr}/reviews?per_page=100"
    try:
        pages = json.loads(
            subprocess.check_output(["gh", "api", "--paginate", "--slurp", endpoint])
        )
    except subprocess.CalledProcessError:
        fail(f"Could not verify owner approval for {changed[0]!r}")
    latest = {}
    for page in pages:
        for review in page:
            if review["state"] in {"APPROVED", "DISMISSED", "CHANGES_REQUESTED"}:
                latest["@" + review["user"]["login"].lower()] = review
    for name in changed:
        owner = rules.get(protected_rule(name), "").lower()
        review = latest.get(owner, {})
        if (
            owner == "@repository-owner"
            or review.get("state") != "APPROVED"
            or review.get("commit_id") != head
        ):
            fail(
                f"Current-head CODEOWNER approval required for {name!r} ({owner or 'missing owner'})"
            )


def check_diff(pull_request):
    ref = "origin/main"
    if (
        not pull_request
        and subprocess.run(
            ["git", "rev-parse", "--verify", "--quiet", ref],
            check=False,
            stdout=subprocess.DEVNULL,
        ).returncode
    ):
        return
    records = iter(
        git("diff", "--name-status", "-z", "--find-renames", ref + "...HEAD").split(
            "\0"
        )[:-1]
    )
    protected = []
    for status in records:
        old = next(records)
        new = next(records) if status.startswith("R") else old
        if status[0] in "DR" and old in CANONICAL:
            fail(f"Canonical path deleted or renamed: {old!r}")
        for name in {old, new}:
            if protected_rule(name):
                protected.append(name)
    if pull_request and protected:
        verify_reviews(sorted(protected))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pull-request", action="store_true")
    parser.add_argument("--tracked-only", action="store_true")
    args = parser.parse_args()
    if args.tracked_only:
        check_tracked()
        return
    if args.pull_request and not re.fullmatch(
        r"(feat|fix|chore|docs)/[a-z0-9._-]+", os.environ.get("PR_BRANCH", "")
    ):
        fail(f"Invalid PR branch: {os.environ.get('PR_BRANCH')!r}")
    check_diff(args.pull_request)
    for name in sorted(CANONICAL):
        path = Path(name)
        for directory in reversed(path.parents):
            if directory.is_symlink() or not directory.is_dir():
                fail(f"Missing or replaced canonical directory: {str(directory)!r}")
        if path.is_symlink() or not path.is_file():
            fail(f"Missing or replaced canonical file: {name!r}")
    check_tracked()
    print(f"Verified {len(CANONICAL)} canonical files and their directories.")


if __name__ == "__main__":
    main()

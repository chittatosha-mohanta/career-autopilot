from fastapi import FastAPI

from .routers import applications, interview_prep, jobs, outreach, profile, quota

app = FastAPI(title="Career Autopilot")
for module in (quota, profile, jobs, applications, outreach, interview_prep):
    app.include_router(module.router)


@app.get("/health")
def health():
    return {"status": "ok"}

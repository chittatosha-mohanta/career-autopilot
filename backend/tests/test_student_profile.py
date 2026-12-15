import base64
import io

import pytest
from app.database import get_db
from app.main import app
from app.models import Base
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session


@pytest.fixture
def student(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'test.db'}")
    Base.metadata.create_all(engine)

    def test_db():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = test_db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.pop(get_db)
        engine.dispose()


def test_private_profile_round_trip(student):
    credentials = {"email": "Student@example.org", "password": "example-pass-12"}
    assert student.get("/profile/me").status_code == 401
    assert student.post("/profile/signup", json=credentials).status_code == 201
    buf = io.BytesIO()
    Image.new("RGB", (12, 12)).save(buf, "PNG")
    profile = {
        "name": "Student",
        "projects": "Portfolio",
        "photo": "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode(),
    }
    saved = student.put("/profile/me", json=profile).json()["profile"]
    assert saved["photo"].startswith("data:image/jpeg;base64,")
    assert saved["projects"] == "Portfolio"
    assert (
        student.put("/profile/me", json={**profile, "photo": "invalid"}).status_code
        == 422
    )
    cookie = student.cookies.get("student_session")
    assert student.post("/profile/logout").status_code == 200
    student.cookies.set("student_session", cookie)
    assert student.get("/profile/me").status_code == 401
    student.cookies.clear()
    assert (
        student.post(
            "/profile/login", json={**credentials, "password": "incorrect"}
        ).status_code
        == 401
    )
    assert (
        student.post(
            "/profile/signup", json={**credentials, "email": "other@example.org"}
        ).json()["profile"]
        is None
    )
    assert student.get("/profile/me").json()["profile"] is None
    assert student.post("/profile/login", json=credentials).json()["profile"] == saved
    assert (
        student.put(
            "/profile/me", json={**saved, "name": "Updated", "photo": ""}
        ).json()["profile"]["name"]
        == "Updated"
    )

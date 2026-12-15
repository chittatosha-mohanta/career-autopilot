"""Student accounts, cookie sessions and private profile records."""

import base64
import binascii
import hashlib
import hmac
import io
import re
import secrets
import time
from typing import Annotated, Union

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from PIL import Image, ImageOps
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..config import Settings
from ..database import get_db
from ..models import StudentSession, User

router = APIRouter(prefix="/profile", tags=["Student profile"])
COOKIE = "student_session"
SESSION_SECONDS = 7 * 86400


Db = Annotated[Session, Depends(get_db)]


class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        value = value.strip().lower()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("Enter a valid email address")
        return value


class Qualification(BaseModel):
    details: str = Field(default="", max_length=2000)
    level: str = Field(min_length=1, max_length=120)
    qualification: str = Field(default="", max_length=120)
    institution: str = Field(default="", max_length=200)
    degree: str = Field(default="", max_length=200)
    graduation: str = Field(default="", pattern=r"^(|[0-9]{4})$")


class PortfolioEntry(BaseModel):
    title: str = Field(default="", max_length=200)
    description: str = Field(default="", max_length=4000)


class Experience(PortfolioEntry):
    organization: str = Field(default="", max_length=200)
    start: str = Field(default="", max_length=7)
    end: str = Field(default="", max_length=7)


class Project(PortfolioEntry):
    role: str = Field(default="", max_length=200)
    tools: str = Field(default="", max_length=200)
    link: str = Field(default="", max_length=2048)


class Profile(BaseModel):
    education: list[Qualification] = Field(default_factory=list)
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    name: str = Field(min_length=1, max_length=120)
    headline: str = Field(default="", max_length=160)
    location: str = Field(default="", max_length=160)
    phone: str = Field(default="", max_length=40)
    institution: str = Field(default="", max_length=200)
    degree: str = Field(default="", max_length=200)
    graduation: str = Field(default="", pattern=r"^(|[0-9]{4})$")
    skills: str = Field(default="", max_length=1500)
    about: str = Field(default="", max_length=3000)
    experience: Union[Annotated[str, Field(max_length=4000)], list[Experience]] = ""  # noqa: UP007
    projects: Union[Annotated[str, Field(max_length=4000)], list[Project]] = ""  # noqa: UP007
    photo: str = Field(default="", max_length=2800000)


def clean_photo(value):
    if not value:
        return ""
    try:
        header, content = value.split(",", 1)
        if header not in {"data:image/png;base64", "data:image/jpeg;base64"}:
            raise ValueError
        raw = base64.b64decode(content, validate=True)
        if len(raw) > 2 * 1024**2:
            raise ValueError
        with Image.open(io.BytesIO(raw), formats=("JPEG", "PNG")) as image:
            if image.width * image.height > 16000000:
                raise ValueError
            image.thumbnail((640, 640))
            buf = io.BytesIO()
            ImageOps.exif_transpose(image).convert("RGB").save(
                buf, format="JPEG", quality=85
            )
        return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    except (ValueError, OSError, Image.DecompressionBombError, binascii.Error):
        raise HTTPException(
            422, "Choose a JPG or PNG under 2 MB and 16 megapixels."
        ) from None


def derive(password, salt):
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode(), bytes.fromhex(salt), 600000
    ).hex()


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def session_for(request, db):
    session = db.get(StudentSession, digest(request.cookies.get(COOKIE, "")))
    if not session or session.expires <= time.time():
        raise HTTPException(401, "Please sign in.")
    return session


def signed_in(request: Request, db: Db):
    return db.get(User, session_for(request, db).user_id)


def account(user):
    return {"email": user.email, "profile": user.profile}


def issue_session(user, db, response):
    token = secrets.token_urlsafe(32)
    db.add(
        StudentSession(
            token_hash=digest(token),
            user_id=user.id,
            expires=int(time.time()) + SESSION_SECONDS,
        )
    )
    db.commit()
    response.set_cookie(
        COOKIE,
        token,
        httponly=True,
        samesite="strict",
        secure=Settings().secure_cookies,
        max_age=SESSION_SECONDS,
    )
    return account(user)


@router.post("/signup", status_code=201)
def signup(data: Credentials, response: Response, db: Db):
    salt = secrets.token_hex(16)
    user = User(
        email=data.email, password_hash=salt + "." + derive(data.password, salt)
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409, "An account already uses this email. Please sign in."
        ) from None
    return issue_session(user, db, response)


@router.post("/login")
def login(data: Credentials, response: Response, db: Db):
    user = db.query(User).filter_by(email=data.email).one_or_none()
    salt, expected = user.password_hash.split(".") if user else ("00" * 16, "")
    if not hmac.compare_digest(derive(data.password, salt), expected):
        raise HTTPException(401, "Email or password is incorrect.")
    return issue_session(user, db, response)


@router.get("/me")
def me(response: Response, user: Annotated[User, Depends(signed_in)]):
    response.headers["Cache-Control"] = "no-store"
    return account(user)


@router.put("/me")
def save(data: Profile, user: Annotated[User, Depends(signed_in)], db: Db):
    values = data.model_dump()
    if "education" not in data.model_fields_set:
        values.pop("education")
    if not user.profile or values["photo"] != user.profile["photo"]:
        values["photo"] = clean_photo(values["photo"])
    user.profile = values
    db.commit()
    return account(user)


@router.post("/logout")
def logout(request: Request, response: Response, db: Db):
    db.delete(session_for(request, db))
    db.commit()
    response.delete_cookie(COOKIE)
    return {"signed_out": True}

from fastapi import APIRouter, Cookie, HTTPException, Response, status
from sqlalchemy import func, or_, select

from app.constants import HealthCheckStatus
from app.core.config import settings
from app.core.deps import CurrentUser, DbSession
from app.core.security import TokenError, create_token, decode_token, hash_password, verify_password
from app.models import HealthCheck, User
from app.schemas.auth import AccessOut, LoginIn, LoginOut
from app.schemas.user import RegisterIn, UserOut, UserUpdate
from app.services.serializers import user_out

router = APIRouter(prefix="/auth", tags=["auth"])

REFRESH_COOKIE = "refresh_token"
REFRESH_COOKIE_PATH = "/api/auth"


def set_refresh_cookie(response: Response, user: User) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=create_token(user.id, user.role.value, "refresh"),
        max_age=settings.JWT_REFRESH_TTL_DAYS * 24 * 3600,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path=REFRESH_COOKIE_PATH,
    )


async def build_user_out(db: DbSession, user: User) -> UserOut:
    latest = await db.scalar(
        select(HealthCheck.status)
        .where(HealthCheck.donor_id == user.id)
        .order_by(HealthCheck.submitted_at.desc(), HealthCheck.id.desc())
        .limit(1)
    )
    approved = await db.scalar(
        select(func.count(HealthCheck.id)).where(
            HealthCheck.donor_id == user.id, HealthCheck.status == HealthCheckStatus.APPROVED
        )
    )
    return user_out(user, latest, bool(approved))


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def register(data: RegisterIn, db: DbSession) -> UserOut:
    email = data.email.lower()
    existing = await db.scalar(
        select(User).where(
            or_(func.lower(User.email) == email, func.lower(User.username) == data.username.lower())
        )
    )
    if existing is not None:
        field = "email" if existing.email.lower() == email else "username"
        raise HTTPException(status.HTTP_409_CONFLICT, f"An account with this {field} already exists")
    user = User(
        email=email,
        username=data.username,
        hashed_password=hash_password(data.password),
        first_name=data.first_name.strip(),
        last_name=data.last_name.strip(),
        phone_number=data.phone_number.strip(),
        role=data.role,
        governorate=data.governorate,
        city=data.city.strip(),
        blood_type=data.blood_type,
        is_available=True,
        is_active=True,
    )
    db.add(user)
    await db.commit()
    return user_out(user)


@router.post("/login", response_model=LoginOut)
async def login(data: LoginIn, response: Response, db: DbSession) -> LoginOut:
    user = await db.scalar(select(User).where(func.lower(User.email) == data.email.lower()))
    if user is None or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account has been deactivated")
    set_refresh_cookie(response, user)
    return LoginOut(
        access=create_token(user.id, user.role.value, "access"), user=await build_user_out(db, user)
    )


@router.post("/refresh", response_model=AccessOut)
async def refresh(
    response: Response, db: DbSession, refresh_token: str | None = Cookie(default=None)
) -> AccessOut:
    if not refresh_token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "No refresh token")
    try:
        payload = decode_token(refresh_token, "refresh")
    except TokenError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc)) from exc
    user = await db.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found or inactive")
    set_refresh_cookie(response, user)  # rotation: a fresh refresh token on every refresh
    return AccessOut(access=create_token(user.id, user.role.value, "access"))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(response: Response) -> Response:
    response.delete_cookie(REFRESH_COOKIE, path=REFRESH_COOKIE_PATH)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser, db: DbSession) -> UserOut:
    return await build_user_out(db, user)


@router.patch("/me", response_model=UserOut)
async def update_me(data: UserUpdate, user: CurrentUser, db: DbSession) -> UserOut:
    for field, value in data.model_dump(exclude_unset=True).items():
        if value is None and field not in ("latitude", "longitude"):
            continue
        setattr(user, field, value.strip() if isinstance(value, str) else value)
    await db.commit()
    return await build_user_out(db, user)

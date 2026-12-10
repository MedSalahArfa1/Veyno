from pydantic import EmailStr

from app.schemas.common import Schema
from app.schemas.user import UserOut


class LoginIn(Schema):
    email: EmailStr
    password: str


class AccessOut(Schema):
    access: str


class LoginOut(Schema):
    access: str
    user: UserOut

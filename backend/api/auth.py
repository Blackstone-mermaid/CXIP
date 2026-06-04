from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from database.db import user_find_by_email, user_create
from utils.security import hash_password, verify_password, create_access_token
from utils.auth_deps import get_current_user

router = APIRouter()

class SignupBody(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "analyst"

class LoginBody(BaseModel):
    email: EmailStr
    password: str

def _safe_id(user: dict) -> str:
    """Always return id as string — SQLite gives int, avoid .slice() crash."""
    return str(user.get("id", ""))

@router.post("/signup", status_code=201)
async def signup(body: SignupBody):
    if await user_find_by_email(body.email):
        raise HTTPException(400, "Email already registered.")
    await user_create(body.name, body.email, hash_password(body.password), body.role)
    token = create_access_token({"sub": body.email})
    return {
        "access_token": token, "token_type": "bearer",
        "user": {"id": "", "name": body.name, "email": body.email, "role": body.role},
    }

@router.post("/login")
async def login(body: LoginBody):
    user = await user_find_by_email(body.email)
    if not user or not verify_password(body.password, user["password"]):
        raise HTTPException(401, "Invalid credentials.")
    token = create_access_token({"sub": body.email})
    return {
        "access_token": token, "token_type": "bearer",
        "user": {"id": _safe_id(user), "name": user.get("name", ""),
                 "email": user["email"], "role": user.get("role", "analyst")},
    }

@router.post("/token")
async def token_login(form: OAuth2PasswordRequestForm = Depends()):
    user = await user_find_by_email(form.username)
    if not user or not verify_password(form.password, user["password"]):
        raise HTTPException(401, "Invalid credentials.")
    return {"access_token": create_access_token({"sub": form.username}), "token_type": "bearer"}

@router.get("/me")
async def me(current_user: dict = Depends(get_current_user)):
    return {
        "id":    _safe_id(current_user),
        "name":  current_user.get("name", ""),
        "email": current_user["email"],
        "role":  current_user.get("role", "analyst"),
    }

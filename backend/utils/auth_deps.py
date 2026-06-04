from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from database.db import user_find_by_email
from utils.security import decode_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

async def get_current_user(token: str = Depends(oauth2_scheme)):
    exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    if not payload:
        raise exc
    email = payload.get("sub")
    if not email:
        raise exc
    user = await user_find_by_email(email)
    if not user:
        raise exc
    return user

#!/usr/bin/env python3
"""
Creates default admin user in SQLite.
Run once after starting the backend: python seed.py
"""
import asyncio
import bcrypt
from database.db import init_db, user_find_by_email, user_create

async def seed():
    await init_db()
    if await user_find_by_email("admin@cxip.ai"):
        print("Admin user already exists.")
        return
    hashed = bcrypt.hashpw("Admin@1234".encode(), bcrypt.gensalt()).decode()
    await user_create("Platform Admin", "admin@cxip.ai", hashed, "admin")
    print("Admin user created.")
    print("  Email:    admin@cxip.ai")
    print("  Password: Admin@1234")

asyncio.run(seed())

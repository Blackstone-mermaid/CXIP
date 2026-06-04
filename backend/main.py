import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database.db import init_db
from api import auth, upload, analytics, sentiment, topics, csi, churn, recommendations

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()          # creates cxip.db and all tables on startup
    yield

app = FastAPI(title="CXIP API", version="1.0.0", docs_url="/api/docs", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"],
)

os.makedirs("uploads", exist_ok=True)

app.include_router(auth.router,            prefix="/api/auth")
app.include_router(upload.router,          prefix="/api/upload")
app.include_router(analytics.router,       prefix="/api/analytics")
app.include_router(sentiment.router,       prefix="/api/sentiment")
app.include_router(topics.router,          prefix="/api/topics")
app.include_router(csi.router,             prefix="/api/csi")
app.include_router(churn.router,           prefix="/api/churn")
app.include_router(recommendations.router, prefix="/api/recommendations")

@app.get("/api/health")
async def health():
    return {"status": "ok", "db": "sqlite"}

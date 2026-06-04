from fastapi import APIRouter, HTTPException, Depends
from database.db import result_find
from utils.auth_deps import get_current_user

router = APIRouter()

@router.get("/{dataset_id}")
async def get_recommendations(dataset_id: str, current_user: dict = Depends(get_current_user)):
    doc = await result_find(dataset_id, "recommendations")
    if not doc:
        raise HTTPException(404, "Recommendations not found.")
    return doc

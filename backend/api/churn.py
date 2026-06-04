from fastapi import APIRouter, HTTPException, Depends
from database.db import result_find
from utils.auth_deps import get_current_user

router = APIRouter()

@router.get("/{dataset_id}")
async def get_churn(dataset_id: str, current_user: dict = Depends(get_current_user)):
    doc = await result_find(dataset_id, "churn")
    if not doc:
        raise HTTPException(404, "Churn results not found.")
    if "all_customers" in doc:
        doc["all_customers"] = doc["all_customers"][:100]
    return doc

from fastapi import APIRouter, HTTPException, Depends
from database.db import dataset_find, result_find
from utils.auth_deps import get_current_user

router = APIRouter()

@router.get("/{dataset_id}/overview")
async def overview(dataset_id: str, current_user: dict = Depends(get_current_user)):
    ds = await dataset_find(dataset_id)
    if not ds:
        raise HTTPException(404, "Dataset not found.")
    sent  = await result_find(dataset_id, "sentiment")
    csi   = await result_find(dataset_id, "csi")
    churn = await result_find(dataset_id, "churn")
    vader = (sent or {}).get("aggregate", {}).get("vader", {})
    return {
        "dataset_id":          dataset_id,
        "filename":            ds.get("filename", ""),
        "status":              ds.get("status", "unknown"),
        "progress":            ds.get("progress", 0),
        "total_reviews":       ds.get("rows", 0),
        "avg_rating":          (csi or {}).get("avg_rating", 0),
        "overall_csi":         (csi or {}).get("overall_csi", 0),
        "positive_pct":        vader.get("positive_pct", 0),
        "negative_pct":        vader.get("negative_pct", 0),
        "neutral_pct":         vader.get("neutral_pct", 0),
        "high_risk_customers": ((churn or {}).get("summary") or {}).get("high_risk_count", 0),
        "detected_cols":       ds.get("detected_cols", {}),
    }

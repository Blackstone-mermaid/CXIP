import io, os, uuid
from datetime import datetime, timezone
import pandas as pd
from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from database.db import dataset_insert, dataset_find, dataset_list, dataset_delete
from services.pipeline_runner import run_full_pipeline
from utils.auth_deps import get_current_user
from utils.column_detector import validate_dataset

router = APIRouter()
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/csv")
async def upload_csv(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "Only CSV files are accepted.")
    raw = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(raw))
    except Exception as e:
        raise HTTPException(422, f"Cannot parse CSV: {e}")
    if df.empty or len(df.columns) < 2:
        raise HTTPException(422, "CSV is empty or has fewer than 2 columns.")
    df = df.loc[:, ~df.columns.str.match(r"^Unnamed")].reset_index(drop=True)

    info = validate_dataset(df)
    dataset_id = str(uuid.uuid4())
    file_path = os.path.join(UPLOAD_DIR, f"{dataset_id}.csv")
    with open(file_path, "wb") as f:
        f.write(raw)

    await dataset_insert({
        "dataset_id": dataset_id, "filename": file.filename,
        "file_path": file_path, "rows": info["rows"], "columns": info["columns"],
        "col_names": info["col_names"], "detected_cols": info["detected"],
        "missing_pct": info["missing_pct"], "issues": info["issues"],
        "uploaded_by": current_user["email"], "status": "queued", "progress": 0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    background_tasks.add_task(run_full_pipeline, dataset_id, df, info["detected"])
    return {
        "dataset_id": dataset_id, "filename": file.filename,
        "rows": info["rows"], "columns": info["columns"],
        "detected_cols": info["detected"], "issues": info["issues"], "status": "queued",
    }

@router.get("/datasets")
async def list_datasets(current_user: dict = Depends(get_current_user)):
    rows = await dataset_list()
    for r in rows:
        r.pop("file_path", None)
    return rows

@router.get("/datasets/{dataset_id}")
async def get_dataset(dataset_id: str, current_user: dict = Depends(get_current_user)):
    doc = await dataset_find(dataset_id)
    if not doc:
        raise HTTPException(404, "Dataset not found.")
    doc.pop("file_path", None)
    return doc

@router.delete("/datasets/{dataset_id}")
async def delete_dataset(dataset_id: str, current_user: dict = Depends(get_current_user)):
    doc = await dataset_find(dataset_id)
    if not doc:
        raise HTTPException(404, "Dataset not found.")
    fp = doc.get("file_path", "")
    if fp and os.path.exists(fp):
        os.remove(fp)
    await dataset_delete(dataset_id)
    return {"message": "Deleted."}

@router.get("/datasets/{dataset_id}/preview")
async def preview(dataset_id: str, current_user: dict = Depends(get_current_user)):
    doc = await dataset_find(dataset_id)
    if not doc:
        raise HTTPException(404, "Dataset not found.")
    fp = doc.get("file_path", "")
    if not fp or not os.path.exists(fp):
        raise HTTPException(404, "File not on disk.")
    df = pd.read_csv(fp, nrows=50).fillna("")
    return {"columns": list(df.columns), "rows": df.to_dict(orient="records")}

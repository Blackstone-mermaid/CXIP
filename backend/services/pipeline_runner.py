import traceback
from datetime import datetime, timezone
import pandas as pd

from preprocessing.text_cleaner import preprocess_dataframe
from ml.sentiment_model         import run_sentiment_pipeline
from ml.topic_model             import run_topic_pipeline
from ml.csi_calculator          import compute_csi
from ml.churn_model             import run_churn_pipeline
from ml.recommendation_engine   import generate_recommendations
from database.db import dataset_update, result_upsert

FREE_TIER_ROW_CAP = 10_000

async def _progress(dataset_id, pct):
    await dataset_update(dataset_id, {"progress": pct})

async def run_full_pipeline(dataset_id: str, df: pd.DataFrame, detected_cols: dict):
    try:
        await dataset_update(dataset_id, {"status": "processing", "progress": 5})

        if len(df) > FREE_TIER_ROW_CAP:
            df = df.sample(n=FREE_TIER_ROW_CAP, random_state=42).reset_index(drop=True)

        text_col   = detected_cols.get("text")
        rating_col = detected_cols.get("rating")
        dept_col   = detected_cols.get("department")
        cat_col    = detected_cols.get("category")
        date_col   = detected_cols.get("date")
        cust_col   = detected_cols.get("customer_id")

        # Preprocess
        if text_col and text_col in df.columns:
            df = preprocess_dataframe(df, text_col)
        else:
            df = df.copy()
            df["clean_text"] = ""
        df = df.reset_index(drop=True)
        await _progress(dataset_id, 15)

        # Sentiment
        sent = run_sentiment_pipeline(df, text_col, rating_col)
        await result_upsert(dataset_id, "sentiment", sent)
        await _progress(dataset_id, 40)

        # Topics
        topics = run_topic_pipeline(df, sent["records"])
        await result_upsert(dataset_id, "topics", topics)
        await _progress(dataset_id, 58)

        # CSI
        csi = compute_csi(df, sent["records"], rating_col, dept_col, cat_col, date_col)
        await result_upsert(dataset_id, "csi", csi)
        await _progress(dataset_id, 74)

        # Churn
        churn = run_churn_pipeline(df, sent["records"], rating_col, cust_col)
        await result_upsert(dataset_id, "churn", churn)
        await _progress(dataset_id, 88)

        # Recommendations
        recs = generate_recommendations(
            sent.get("aggregate", {}), topics, csi, churn
        )
        await result_upsert(dataset_id, "recommendations", {"recommendations": recs})
        await _progress(dataset_id, 100)

        await dataset_update(dataset_id, {
            "status": "ready", "progress": 100,
            "completed_at": datetime.now(timezone.utc).isoformat(),
        })

    except Exception as e:
        await dataset_update(dataset_id, {
            "status": "error",
            "error": str(e) + "\n" + traceback.format_exc()
        })

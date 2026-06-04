"""
Customer Satisfaction Index (CSI):
  CSI = 0.5 × NormRating + 0.3 × SentimentScore + 0.2 × PositivityIndex
Normalized to [0–100]. Works even when some components are missing.
"""
import pandas as pd
import numpy as np
from typing import Optional


def _norm(val, lo=1, hi=5) -> float:
    if hi == lo:
        return 50.0
    return float(np.clip((val - lo) / (hi - lo) * 100, 0, 100))


def compute_csi(df, sentiment_records, rating_col, dept_col, cat_col, date_col) -> dict:
    n = len(df)
    if n == 0:
        return {}

    # Rating component
    if rating_col and rating_col in df.columns:
        ratings    = pd.to_numeric(df[rating_col], errors="coerce").fillna(3)
        avg_rating = float(ratings.mean())
        norm_r     = _norm(avg_rating, 1, 5)
    else:
        ratings    = pd.Series([3.0] * n)
        avg_rating = 3.0
        norm_r     = 50.0

    # Sentiment component — use primary_score if available, else vader_score
    if sentiment_records:
        sent_scores = np.array([
            r.get("primary_score", r.get("vader_score", 0.5))
            for r in sentiment_records
        ])
    else:
        sent_scores = np.full(n, 0.5)
    avg_sent = float(sent_scores.mean())

    # Positivity component
    if sentiment_records:
        pos_count  = sum(1 for r in sentiment_records
                         if r.get("primary_label", r.get("vader_label", "")) == "Positive")
        positivity = pos_count / n
    else:
        positivity = 0.5

    overall = round(0.5 * norm_r + 0.3 * (avg_sent * 100) + 0.2 * (positivity * 100), 2)

    sent_df = pd.DataFrame(sentiment_records) if sentiment_records else pd.DataFrame()

    def group_csi(group_col):
        result = []
        if not group_col or group_col not in df.columns:
            return result
        for name, grp in df.groupby(group_col, observed=True):
            idx    = grp.index.tolist()
            r_vals = pd.to_numeric(
                grp[rating_col] if rating_col else pd.Series([3] * len(grp)),
                errors="coerce"
            ).fillna(3)
            nr = _norm(r_vals.mean(), 1, 5)
            if not sent_df.empty and "index" in sent_df.columns:
                gs = sent_df[sent_df["index"].isin(idx)]
                score_col = "primary_score" if "primary_score" in sent_df.columns else "vader_score"
                label_col = "primary_label" if "primary_label" in sent_df.columns else "vader_label"
                ns = float(gs[score_col].mean()) * 100 if not gs.empty and score_col in gs.columns else 50.0
                pp = float((gs[label_col] == "Positive").mean()) * 100 if not gs.empty and label_col in gs.columns else 50.0
            else:
                ns, pp = 50.0, 50.0
            result.append({
                "name":         str(name),
                "csi":          round(0.5 * nr + 0.3 * ns + 0.2 * pp, 2),
                "avg_rating":   round(float(r_vals.mean()), 2),
                "review_count": len(grp),
            })
        result.sort(key=lambda x: x["csi"], reverse=True)
        return result

    dept_csi = group_csi(dept_col)
    cat_csi  = group_csi(cat_col)

    # Monthly trend
    monthly_csi = []
    if date_col and date_col in df.columns:
        try:
            df2 = df.copy()
            df2["_dt"]  = pd.to_datetime(df2[date_col], errors="coerce")
            df2["_mon"] = df2["_dt"].dt.to_period("M").astype(str)
            for month, grp in df2.dropna(subset=["_mon"]).groupby("_mon", observed=True):
                idx    = grp.index.tolist()
                r_vals = pd.to_numeric(
                    grp[rating_col] if rating_col else pd.Series([3] * len(grp)),
                    errors="coerce"
                ).fillna(3)
                nr = _norm(r_vals.mean(), 1, 5)
                if not sent_df.empty and "index" in sent_df.columns:
                    gs = sent_df[sent_df["index"].isin(idx)]
                    score_col = "primary_score" if "primary_score" in sent_df.columns else "vader_score"
                    label_col = "primary_label" if "primary_label" in sent_df.columns else "vader_label"
                    ns = float(gs[score_col].mean()) * 100 if not gs.empty and score_col in gs.columns else 50.0
                    pp = float((gs[label_col] == "Positive").mean()) * 100 if not gs.empty and label_col in gs.columns else 50.0
                else:
                    ns, pp = 50.0, 50.0
                monthly_csi.append({
                    "month":   str(month),
                    "csi":     round(0.5 * nr + 0.3 * ns + 0.2 * pp, 2),
                    "reviews": len(grp),
                })
            monthly_csi.sort(key=lambda x: x["month"])
        except Exception:
            pass

    return {
        "overall_csi":    overall,
        "avg_rating":     round(avg_rating, 2),
        "avg_sentiment":  round(avg_sent, 4),
        "positivity_pct": round(positivity * 100, 1),
        "dept_csi":       dept_csi[:20],
        "cat_csi":        cat_csi[:20],
        "monthly_csi":    monthly_csi,
    }

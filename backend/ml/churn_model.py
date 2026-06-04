"""
Churn prediction — GradientBoosting (50 shallow trees).
Uses primary_label/primary_score from sentiment records.
Falls back to rule-based scoring if model fails.
"""
import pandas as pd
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import roc_auc_score, accuracy_score

FEAT_COLS = ["avg_rating","low_rating_ratio","avg_sentiment",
             "neg_ratio","pos_ratio","review_count"]


def build_features(df, sentiment_records, rating_col, cust_col):
    sent_df = pd.DataFrame(sentiment_records) if sentiment_records else pd.DataFrame()

    # Use primary_label if available else vader_label
    label_col = "primary_label" if (not sent_df.empty and "primary_label" in sent_df.columns) else "vader_label"
    score_col = "primary_score" if (not sent_df.empty and "primary_score" in sent_df.columns) else "vader_score"

    if cust_col and cust_col in df.columns:
        groups = df.groupby(cust_col, observed=True)
    else:
        df = df.copy()
        df["_cid"] = range(len(df))
        groups = df.groupby("_cid", observed=True)

    rows = []
    for cid, grp in groups:
        idx = grp.index.tolist()
        if rating_col and rating_col in grp.columns:
            r_vals      = pd.to_numeric(grp[rating_col], errors="coerce").dropna()
            avg_rating  = float(r_vals.mean()) if len(r_vals) else 3.0
            low_r_ratio = float((r_vals <= 2).mean()) if len(r_vals) else 0.0
        else:
            avg_rating, low_r_ratio = 3.0, 0.0

        if not sent_df.empty and "index" in sent_df.columns:
            gs        = sent_df[sent_df["index"].isin(idx)]
            avg_sent  = float(gs[score_col].mean()) if not gs.empty and score_col in gs.columns else 0.5
            neg_ratio = float((gs[label_col] == "Negative").mean()) if not gs.empty and label_col in gs.columns else 0.0
            pos_ratio = float((gs[label_col] == "Positive").mean()) if not gs.empty and label_col in gs.columns else 0.5
        else:
            avg_sent, neg_ratio, pos_ratio = 0.5, 0.0, 0.5

        churn_label = 1 if (avg_rating <= 2.5 and neg_ratio >= 0.5) else 0

        rows.append({
            "customer_id":      str(cid),
            "review_count":     len(grp),
            "avg_rating":       avg_rating,
            "low_rating_ratio": low_r_ratio,
            "avg_sentiment":    avg_sent,
            "neg_ratio":        neg_ratio,
            "pos_ratio":        pos_ratio,
            "churn_label":      churn_label,
        })
    return pd.DataFrame(rows)


def run_churn_pipeline(df, sentiment_records, rating_col=None, cust_col=None) -> dict:
    feat_df = build_features(df, sentiment_records, rating_col, cust_col)
    if len(feat_df) < 5:
        return {"error": "Insufficient data.", "high_risk": [],
                "summary": {}, "risk_dist": {}, "all_customers": []}

    X = feat_df[FEAT_COLS].values
    y = feat_df["churn_label"].values
    metrics = {}

    try:
        if y.sum() >= 2 and (y == 0).sum() >= 2:
            X_tr, X_te, y_tr, y_te = train_test_split(
                X, y, test_size=0.2, random_state=42, stratify=y)
        else:
            X_tr, X_te, y_tr, y_te = X, X, y, y

        gb = GradientBoostingClassifier(
            n_estimators=50, max_depth=2,
            learning_rate=0.1, subsample=0.8, random_state=42)
        gb.fit(X_tr, y_tr)
        probs = gb.predict_proba(X)[:, 1]

        feat_df["churn_probability"] = probs
        feat_df["risk_level"] = pd.cut(
            probs, bins=[0, 0.33, 0.66, 1.0],
            labels=["Low","Medium","High"]
        ).astype(str)

        if len(np.unique(y_te)) > 1:
            metrics["auc"] = round(roc_auc_score(y_te, gb.predict_proba(X_te)[:,1]), 4)
        metrics["accuracy"] = round(accuracy_score(y_te, gb.predict(X_te)), 4)
        metrics["feature_importance"] = dict(
            zip(FEAT_COLS, [round(float(v), 4) for v in gb.feature_importances_]))

    except Exception as e:
        feat_df["churn_probability"] = (
            feat_df["low_rating_ratio"] * 0.5 +
            feat_df["neg_ratio"]        * 0.3 +
            (1 - feat_df["avg_sentiment"]) * 0.2
        ).clip(0, 1)
        feat_df["risk_level"] = pd.cut(
            feat_df["churn_probability"],
            bins=[0, 0.33, 0.66, 1.0], labels=["Low","Medium","High"]
        ).astype(str)
        metrics["note"] = f"Rule-based fallback: {e}"

    risk_dist = feat_df["risk_level"].value_counts().to_dict()
    high_risk = (feat_df[feat_df["risk_level"] == "High"]
                 .sort_values("churn_probability", ascending=False).head(50))

    return {
        "summary": {
            "total_customers":   len(feat_df),
            "high_risk_count":   int((feat_df["risk_level"] == "High").sum()),
            "medium_risk_count": int((feat_df["risk_level"] == "Medium").sum()),
            "low_risk_count":    int((feat_df["risk_level"] == "Low").sum()),
            "avg_churn_prob":    round(float(feat_df["churn_probability"].mean()), 4),
            "metrics":           metrics,
        },
        "risk_dist":     risk_dist,
        "high_risk":     high_risk.to_dict(orient="records"),
        "all_customers": feat_df.head(200).to_dict(orient="records"),
    }

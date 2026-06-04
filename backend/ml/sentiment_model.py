"""
Sentiment Analysis Engine — Three-tier approach:
  1. HuggingFace API (distilbert-sst2) — most accurate, used when token provided
  2. VADER — fast lexicon-based fallback, works offline
  3. Logistic Regression on TF-IDF — trained on dataset using rating as proxy

Real-world handling:
  - Skips empty/very short reviews
  - Batches HuggingFace calls (max 500 rows to stay within free API limits)
  - Falls back gracefully if HF API is unavailable
"""
import time
import requests
import pandas as pd
import numpy as np
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, f1_score
from sklearn.preprocessing import LabelEncoder
from utils.config import settings

_vader = SentimentIntensityAnalyzer()

HF_MODEL_URL = "https://api-inference.huggingface.co/models/distilbert-base-uncased-finetuned-sst-2-english"
HF_BATCH_SIZE = 50   # HF free tier: keep batches small
HF_MAX_ROWS   = 500  # cap HF calls to avoid quota exhaustion


# ── HuggingFace API ────────────────────────────────────────────────────────────

def _hf_headers():
    token = settings.HF_API_TOKEN.strip()
    if token:
        return {"Authorization": f"Bearer {token}"}
    return {}


def _hf_batch(texts: list) -> list:
    """Call HF inference API for a batch. Returns list of dicts or None on failure."""
    try:
        resp = requests.post(
            HF_MODEL_URL,
            headers=_hf_headers(),
            json={"inputs": texts},
            timeout=20,
        )
        if resp.status_code == 200:
            return resp.json()
        if resp.status_code == 503:
            # Model is loading — wait and retry once
            time.sleep(15)
            resp2 = requests.post(HF_MODEL_URL, headers=_hf_headers(),
                                  json={"inputs": texts}, timeout=25)
            if resp2.status_code == 200:
                return resp2.json()
    except Exception:
        pass
    return None


def _hf_label_to_sentiment(label: str, score: float) -> dict:
    """Convert HF output (POSITIVE/NEGATIVE) to our 3-class format."""
    if label == "POSITIVE":
        if score >= 0.85:
            return {"label": "Positive", "score": round(score, 4)}
        return {"label": "Neutral",  "score": round(score, 4)}
    else:
        if score >= 0.85:
            return {"label": "Negative", "score": round(1 - score, 4)}
        return {"label": "Neutral",  "score": round(1 - score, 4)}


def run_hf_sentiment(texts: list) -> list | None:
    """
    Run HuggingFace distilbert on up to HF_MAX_ROWS texts.
    Returns per-text dicts or None if API unavailable.
    """
    sample = texts[:HF_MAX_ROWS]
    # Only non-empty texts
    valid_idx  = [i for i, t in enumerate(sample) if t and len(t.strip()) > 3]
    valid_txts = [sample[i][:512] for i in valid_idx]   # HF max 512 tokens

    if not valid_txts:
        return None

    results_map = {}
    for i in range(0, len(valid_txts), HF_BATCH_SIZE):
        batch = valid_txts[i: i + HF_BATCH_SIZE]
        out   = _hf_batch(batch)
        if out is None:
            return None   # API down — fall back to VADER
        for j, item in enumerate(out):
            # HF returns list of [{label, score}] per input
            if isinstance(item, list):
                item = item[0]
            idx = valid_idx[i + j]
            results_map[idx] = _hf_label_to_sentiment(item["label"], item["score"])

    final = []
    for i in range(len(sample)):
        if i in results_map:
            final.append(results_map[i])
        else:
            final.append({"label": "Neutral", "score": 0.5})

    # For rows beyond HF_MAX_ROWS, fill with VADER
    for i in range(HF_MAX_ROWS, len(texts)):
        s = _vader.polarity_scores(texts[i])
        c = s["compound"]
        lbl = "Positive" if c >= 0.05 else "Negative" if c <= -0.05 else "Neutral"
        final.append({"label": lbl, "score": round((c + 1) / 2, 4)})

    return final


# ── VADER ──────────────────────────────────────────────────────────────────────

def vader_sentiment(text: str) -> dict:
    if not text or not text.strip():
        return {"label": "Neutral", "score": 0.5, "compound": 0.0}
    s = _vader.polarity_scores(text)
    c = s["compound"]
    lbl = "Positive" if c >= 0.05 else "Negative" if c <= -0.05 else "Neutral"
    return {"label": lbl, "score": round((c + 1) / 2, 4), "compound": round(c, 4)}


# ── Rating proxy label ─────────────────────────────────────────────────────────

def _rating_to_label(r) -> str:
    try:
        v = float(r)
        return "Positive" if v >= 4 else "Negative" if v <= 2 else "Neutral"
    except (TypeError, ValueError):
        return "Neutral"


# ── Main pipeline ──────────────────────────────────────────────────────────────

def run_sentiment_pipeline(df: pd.DataFrame, text_col: str, rating_col: str = None) -> dict:
    texts = df["clean_text"].fillna("").tolist()
    n     = len(texts)

    hf_used    = False
    hf_results = None

    # Try HuggingFace first if token is set
    if settings.HF_API_TOKEN.strip():
        hf_results = run_hf_sentiment(texts)
        if hf_results:
            hf_used = True

    # VADER pass — always run (used as fallback + for compound scores)
    vader_results = [vader_sentiment(t) for t in texts]
    compounds     = [r["compound"] for r in vader_results]

    # Choose primary labels
    if hf_used and hf_results:
        labels = [r["label"] for r in hf_results]
        scores = [r["score"] for r in hf_results]
    else:
        labels = [r["label"] for r in vader_results]
        scores = [r["score"] for r in vader_results]

    # Logistic Regression using rating as proxy (optional)
    lr_labels  = None
    lr_metrics = {}
    if rating_col and rating_col in df.columns:
        proxy      = df[rating_col].apply(_rating_to_label).tolist()
        safe_texts = [t if t.strip() else "empty" for t in texts]
        try:
            if len(set(proxy)) >= 2:
                tfidf = TfidfVectorizer(max_features=2000, ngram_range=(1, 1),
                                        sublinear_tf=True, min_df=2)
                X  = tfidf.fit_transform(safe_texts)
                le = LabelEncoder()
                y  = le.fit_transform(proxy)
                X_tr, X_te, y_tr, y_te = train_test_split(
                    X, y, test_size=0.2, random_state=42, stratify=y
                )
                lr = LogisticRegression(solver="saga", max_iter=200,
                                        class_weight="balanced", C=1.0, n_jobs=1)
                lr.fit(X_tr, y_tr)
                y_pred    = lr.predict(X_te)
                lr_labels = le.inverse_transform(lr.predict(X)).tolist()
                lr_metrics = {
                    "accuracy": round(accuracy_score(y_te, y_pred), 4),
                    "f1_macro": round(f1_score(y_te, y_pred, average="macro"), 4),
                    "classes":  list(le.classes_),
                }
        except Exception as e:
            lr_metrics = {"error": str(e)}

    # Build per-review records
    records = []
    for i in range(n):
        rec = {
            "index":          i,
            "vader_label":    vader_results[i]["label"],
            "vader_score":    vader_results[i]["score"],
            "vader_compound": compounds[i],
            "primary_label":  labels[i],
            "primary_score":  scores[i],
        }
        if hf_used:
            rec["hf_label"] = labels[i]
        if lr_labels:
            rec["lr_label"] = lr_labels[i]
        records.append(rec)

    def dist(lbl_list):
        total = len(lbl_list) or 1
        pos = lbl_list.count("Positive")
        neg = lbl_list.count("Negative")
        neu = lbl_list.count("Neutral")
        return {
            "positive": pos, "negative": neg, "neutral": neu,
            "positive_pct": round(pos / total * 100, 1),
            "negative_pct": round(neg / total * 100, 1),
            "neutral_pct":  round(neu / total * 100, 1),
        }

    aggregate = {
        "primary":      dist(labels),
        "vader":        dist([r["label"] for r in vader_results]),
        "avg_compound": round(float(np.mean(compounds)), 4),
        "model_used":   "HuggingFace distilbert-sst2" if hf_used else "VADER",
    }
    if lr_labels:
        aggregate["lr"] = dist(lr_labels)

    return {
        "records":    records,
        "aggregate":  aggregate,
        "lr_metrics": lr_metrics,
        "hf_used":    hf_used,
    }

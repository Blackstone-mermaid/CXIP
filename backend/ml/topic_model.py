"""
Topic extraction — MiniBatchKMeans on TF-IDF.
Filters out empty/short texts before clustering.
Auto-labels clusters using keyword matching.
"""
import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.cluster import MiniBatchKMeans
from collections import Counter

LABEL_MAP = {
    frozenset(["size","fit","small","large","true","run","tight","loose","petite"]):
        "Sizing & Fit",
    frozenset(["deliver","ship","arriv","fast","slow","packag","days","transit"]):
        "Delivery & Shipping",
    frozenset(["qualiti","fabric","materi","soft","thin","cheap","stitch","finish"]):
        "Product Quality",
    frozenset(["color","colour","look","beauti","love","gorgeous","pattern","print"]):
        "Appearance & Style",
    frozenset(["price","worth","expens","value","money","cost","afford","budget"]):
        "Pricing & Value",
    frozenset(["support","servic","custom","return","help","staff","exchange","refund"]):
        "Customer Service",
    frozenset(["wash","shrink","clean","care","dry","iron","fade","launder"]):
        "Care & Durability",
    frozenset(["comfort","wear","soft","cozy","light","breath","stretch","casual"]):
        "Comfort & Wearability",
    frozenset(["length","short","long","midi","maxi","knee","ankle","sleeve"]):
        "Length & Coverage",
    frozenset(["occasion","dress","wedding","work","office","party","casual","formal"]):
        "Occasion & Use Case",
}


def _auto_label(keywords: list) -> str:
    kw_set = set(keywords)
    best_match, best_score = "General Feedback", 0
    for hint_set, label in LABEL_MAP.items():
        score = len(kw_set & hint_set)
        if score > best_score:
            best_score, best_match = score, label
    if best_score < 2:
        return "Topic: " + ", ".join(keywords[:3])
    return best_match


def run_topic_pipeline(df: pd.DataFrame, sentiment_records: list, n_topics: int = 6) -> dict:
    texts     = df["clean_text"].fillna("").tolist()
    valid_idx = [i for i, t in enumerate(texts) if len(t.strip()) > 5]
    valid_txt = [texts[i] for i in valid_idx]

    if len(valid_txt) < max(n_topics, 10):
        return {
            "topics": [], "pain_points": [], "n_clusters": 0,
            "error": "Not enough text data for topic extraction.",
        }

    tfidf = TfidfVectorizer(
        max_features=1500, ngram_range=(1, 1),
        min_df=3, max_df=0.90, sublinear_tf=True,
    )
    try:
        X = tfidf.fit_transform(valid_txt)
    except Exception as e:
        return {"topics": [], "pain_points": [], "n_clusters": 0, "error": str(e)}

    k = max(3, min(n_topics, len(valid_txt) // 10, 10))
    km = MiniBatchKMeans(
        n_clusters=k, random_state=42, n_init=3,
        max_iter=100, batch_size=min(1024, len(valid_txt)),
    )
    km.fit(X)

    feature_names   = tfidf.get_feature_names_out()
    order_centroids = km.cluster_centers_.argsort()[:, ::-1]
    sent_map        = {r["index"]: r.get("primary_label", r.get("vader_label", "Neutral"))
                       for r in sentiment_records}

    cluster_map: dict = {}
    for pos, orig_i in enumerate(valid_idx):
        cluster_map.setdefault(int(km.labels_[pos]), []).append(orig_i)

    topics = []
    for cid in range(k):
        kws      = [feature_names[i] for i in order_centroids[cid, :10]]
        indices  = cluster_map.get(cid, [])
        sents    = [sent_map.get(i, "Neutral") for i in indices]
        s_counts = Counter(sents)
        total    = len(indices) or 1
        dominant = s_counts.most_common(1)[0][0] if s_counts else "Neutral"

        topics.append({
            "id":        cid,
            "label":     _auto_label(kws),
            "keywords":  kws,
            "count":     len(indices),
            "pct":       round(len(indices) / len(valid_txt) * 100, 1),
            "sentiment": dominant,
            "sent_dist": {
                "positive": s_counts.get("Positive", 0),
                "negative": s_counts.get("Negative", 0),
                "neutral":  s_counts.get("Neutral",  0),
            },
        })

    topics.sort(key=lambda x: x["count"], reverse=True)
    pain_points = [t for t in topics if t["sentiment"] == "Negative"]

    return {"topics": topics, "pain_points": pain_points[:5], "n_clusters": k}

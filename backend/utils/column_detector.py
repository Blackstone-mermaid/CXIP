"""
Auto-detects semantic column roles from any review/survey CSV.
Tuned to handle datasets like Women's Clothing Reviews:
  columns: Review Text, Rating, Department Name, Division Name, Class Name, Age, Title etc.
"""
import pandas as pd
from typing import Dict, Optional

TEXT_HINTS      = ["review", "text", "comment", "feedback", "description", "body",
                   "content", "message", "notes", "opinion"]
TITLE_HINTS     = ["title", "subject", "headline", "summary", "header"]
RATING_HINTS    = ["rating", "score", "stars", "grade", "satisfaction"]
DATE_HINTS      = ["date", "time", "created", "submitted", "posted", "timestamp"]
DEPT_HINTS      = ["department", "dept", "division"]
CAT_HINTS       = ["category", "class", "type", "product", "item", "brand",
                   "section", "name"]
CUST_HINTS      = ["customer", "user", "reviewer", "member", "cust", "age", "id"]
RECOMMEND_HINTS = ["recommend", "suggested", "approved", "ind"]


def _score(col: str, hints: list) -> int:
    c = col.lower().replace("_", " ").replace("-", " ")
    return sum(h in c for h in hints)


def detect_columns(df: pd.DataFrame) -> Dict[str, Optional[str]]:
    cols = list(df.columns)
    used: set = set()

    def best(hints, numeric=False, text_only=False) -> Optional[str]:
        scored = []
        for c in cols:
            if c in used:
                continue
            s = _score(c, hints)
            if s == 0:
                continue
            if numeric and not pd.api.types.is_numeric_dtype(df[c]):
                continue
            if text_only and pd.api.types.is_numeric_dtype(df[c]):
                continue
            scored.append((s, c))
        if not scored:
            return None
        winner = sorted(scored, reverse=True)[0][1]
        used.add(winner)
        return winner

    # Text: prefer long-text columns (avg char length > 30)
    text_col = best(TEXT_HINTS, text_only=True)
    if text_col is None:
        obj_cols = [c for c in cols if df[c].dtype == object and c not in used]
        if obj_cols:
            avg_lens = {c: df[c].dropna().astype(str).str.len().mean() for c in obj_cols}
            text_col = max(avg_lens, key=avg_lens.get)
            used.add(text_col)

    # Rating: numeric, 1-5 range preferred
    rating_col = best(RATING_HINTS, numeric=True)
    if rating_col is None:
        for c in cols:
            if c in used or not pd.api.types.is_numeric_dtype(df[c]):
                continue
            vals = df[c].dropna()
            if len(vals) > 0 and vals.min() >= 1 and vals.max() <= 5:
                rating_col = c
                used.add(c)
                break

    date_col    = best(DATE_HINTS)
    title_col   = best(TITLE_HINTS, text_only=True)
    dept_col    = best(DEPT_HINTS, text_only=True)
    cat_col     = best(CAT_HINTS, text_only=True)
    cust_col    = best(CUST_HINTS)
    rec_col     = best(RECOMMEND_HINTS, numeric=True)

    return {
        "text":        text_col,
        "rating":      rating_col,
        "date":        date_col,
        "title":       title_col,
        "department":  dept_col,
        "category":    cat_col,
        "customer_id": cust_col,
        "recommend":   rec_col,
    }


def validate_dataset(df: pd.DataFrame) -> dict:
    cols = detect_columns(df)
    issues = []
    if not cols["text"]:
        issues.append("No review text column detected.")
    if not cols["rating"]:
        issues.append("No numeric rating column (1–5) detected.")
    return {
        "rows":        len(df),
        "columns":     len(df.columns),
        "col_names":   list(df.columns),
        "detected":    cols,
        "missing_pct": {c: round(df[c].isna().mean() * 100, 2) for c in df.columns},
        "issues":      issues,
        "valid":       len(issues) == 0,
    }

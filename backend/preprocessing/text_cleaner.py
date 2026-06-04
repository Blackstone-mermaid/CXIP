"""
Real-world text cleaner for customer review datasets.
Handles: missing values, HTML, URLs, special chars, very short texts.
No NLTK required — pure Python.
"""
import re
import string
import pandas as pd

_STOPS = {
    "a","an","the","and","or","but","in","on","at","to","for","of","with","is",
    "was","are","were","be","been","have","has","had","do","does","did","will",
    "would","could","should","this","that","these","those","i","you","he","she",
    "it","we","they","me","him","her","us","them","my","your","his","its","our",
    "their","what","which","who","when","where","how","all","each","some","not",
    "no","just","also","very","so","than","too","up","out","if","about","into",
    "then","now","from","there","here","only","same","more","most","other",
}

_PUNC = str.maketrans(string.punctuation, " " * len(string.punctuation))

MIN_TEXT_LEN = 5   # discard texts shorter than this after cleaning


def clean_text(text: str) -> str:
    if not isinstance(text, str) or not text.strip():
        return ""
    text = text.lower()
    text = re.sub(r"<[^>]+>", " ", text)              # HTML tags
    text = re.sub(r"https?://\S+|www\.\S+", " ", text) # URLs
    text = re.sub(r"\S+@\S+", " ", text)               # emails
    text = text.encode("ascii", "ignore").decode()      # emojis / non-ASCII
    text = text.translate(_PUNC)                        # punctuation → space
    text = re.sub(r"\s+", " ", text).strip()
    tokens = [t for t in text.split() if t not in _STOPS and len(t) > 1]
    return " ".join(tokens)


def preprocess_dataframe(df: pd.DataFrame, text_col: str) -> pd.DataFrame:
    """
    Cleans the review text column.
    Rows with empty text after cleaning keep an empty string
    (they are excluded from ML steps downstream via filtering).
    """
    df = df.copy()
    df[text_col] = df[text_col].fillna("").astype(str)
    df["clean_text"] = df[text_col].apply(clean_text)
    return df

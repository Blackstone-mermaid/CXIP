# CXIP — Customer Experience Intelligence Platform

Enterprise AI analytics platform. Upload a customer review CSV, get automated
sentiment analysis, topic extraction, CSI scoring, churn prediction, and
AI-generated recommendations.

---

## Requirements

- Python 3.10+  →  https://python.org  (tick "Add to PATH" on Windows)
- Node.js 18+   →  https://nodejs.org

No MongoDB. No Docker. Database is SQLite — created automatically.

---

## Backend

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate

# Mac / Linux
source venv/bin/activate

pip install -r requirements.txt
python seed.py
uvicorn main:app --reload --port 8000
```

Runs at http://localhost:8000
API docs at http://localhost:8000/api/docs

---

## Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm start
```

Runs at http://localhost:3000

---

## Login

```
Email:    admin@cxip.ai
Password: Admin@1234
```

---

## HuggingFace Sentiment (Optional — Higher Accuracy)

To enable DistilBERT sentiment analysis via HuggingFace:

1. Create a free account at https://huggingface.co
2. Go to Settings → Access Tokens → New Token (read)
3. Add it to `backend/.env`:
   ```
   HF_API_TOKEN=hf_your_token_here
   ```
4. Restart the backend

Without the token: VADER lexicon model runs offline (no setup needed).
With the token: HuggingFace distilbert-sst2 runs (~91% accuracy on reviews).

---

## CSV Format

Your CSV must contain at minimum:

| Column        | Type   | Example                              | Required |
|---------------|--------|--------------------------------------|----------|
| Review Text   | Text   | "Absolutely wonderful and comfortable" | Yes    |
| Rating        | Number | 4                                    | Yes      |
| Department Name | Text | Tops                                 | Optional |
| Division Name | Text   | General                              | Optional |
| Class Name    | Text   | Blouses                              | Optional |
| Age           | Number | 34                                   | Optional |
| Title         | Text   | "Great fit"                          | Optional |

Column names are auto-detected — exact naming not required.
The platform detects text, rating, date, department, and category
columns automatically from any naming convention.

---

## Notes

- `backend/cxip.db` is created automatically on first run
- `python seed.py` only needs to run once to create the admin user
- Uploaded CSV files saved in `backend/uploads/`
- Datasets > 10,000 rows are sampled for performance on free hosting

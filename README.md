# CineMatrix — Matrix-Based Movie Ranking and Recommendation System

**B.Tech CSE (AI & ML) — Linear Algebra Essentials (Module 6)**

CineMatrix is a full-stack interactive movie analytics, ranking, and content-based recommendation web application powered by real linear algebra computations on the TMDB 5000 dataset (`tmdb_5000_movies.csv` and `tmdb_5000_credits.csv`).

---

## Key Features & Pages

1. **Dashboard**: Dataset KPIs (100 curated TMDB movies, average rating, 15 genres, global dominant eigenvalue $\lambda_1$), Top 5 Ranked, Most Popular, Highest Rated movies, Genre Distribution, Rating Histogram, Rating vs. Popularity scatter plot, and Decade Timeline.
2. **Movie Explorer**: Full search by title/director, filter by genre, minimum rating, release year range, sorting, movie detail modals, and one-click recommendations.
3. **Matrix Analysis**: Construct and inspect the normalized **Movie Feature Matrix $F$** (genres + keyword TF-IDF + normalized numeric metadata) and interactive **Cosine Similarity Heatmap $S = \hat{F}\hat{F}^T$** for preset or custom movie subsets.
4. **Eigenvalue Analysis**: Build symmetric Relationship Matrices ($R = S$ or $R = S - I$), compute exact eigenvalues & eigenvectors via `scipy.linalg.eigh`, highlight dominant eigenvalue $\lambda_1$, inspect normalized importance scores, and visualize Power Iteration convergence.
5. **Movie Ranking**: Interactive sliders to dynamically adjust weights for **Eigenvector Importance ($w_e$)**, **Bayesian Rating ($w_r$)**, and **Popularity ($w_p$)** with live stacked contribution charts and full paginated rankings.
6. **Movie Recommendations**: Content-based cosine similarity recommendations over genres, keywords, cast, director, and overview with percentage match scores and feature-level explanations.
7. **Movie Comparison**: Compare 2 to 6 movies side-by-side with Radar charts, normalized score bar charts, attribute tables, and a pairwise similarity matrix.
8. **About Project**: Complete mathematical methodology, preprocessing audit, architecture overview, and scope/limitations.

---

## Project Structure

```text
lae project/
├── tmdb_5000_movies.csv
├── tmdb_5000_credits.csv
├── README.md
├── backend/
│   ├── app.py                     # Flask REST API server
│   ├── data_loader.py             # CSV preprocessing & SQLite persistence
│   ├── matrix_engine.py           # Feature Matrix, Cosine Similarity & Eigenvalue Engine
│   ├── ranking_engine.py          # Eigenvector + Weighted Ranking Engine
│   ├── recommendation_engine.py   # Content-Based Cosine Recommendation Engine
│   └── requirements.txt
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── index.html
    └── src/
        ├── App.jsx
        ├── api/client.js
        ├── components/
        └── pages/
```

---

## How to Run in VS Code

Open the project folder (`lae project`) in **VS Code**, then open **two integrated terminals** (`Ctrl + Shift + ~`).

### Terminal 1 — Start the Python Flask Backend

```powershell
cd backend
pip install -r requirements.txt
python app.py
```

The Flask API server starts at `http://127.0.0.1:5000`. On the first run, it preprocesses both CSV files, persists the cleaned data to `backend/cinematrix.db`, and computes the global similarity eigenvector.

### Terminal 2 — Start the React Vite Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite (typically `http://localhost:5173`) in your browser. Vite proxies all `/api/*` requests directly to `http://127.0.0.1:5000`.

---

## Deploy Live

### Option A — GitHub Pages (Static + Client-Side Math Engine)
This repository includes `.github/workflows/deploy.yml`, which automatically builds the React frontend (`VITE_STATIC_MODE=true`) using the Python-exported `frontend/public/data/cinematrix_bundle.json` and deploys it to **GitHub Pages**:
1. Open your GitHub repository → **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. The site deploys automatically to `https://<username>.github.io/<repo>/`.

### Option B — Render (Full-Stack Flask + React)

This repository includes `render.yaml`, allowing you to deploy both the React frontend and Flask backend together as one live web app:

1. Push this repo to **GitHub**.
2. Sign in to [Render](https://render.com/) with your GitHub account.
3. Click **New + → Blueprint** (or **New Web Service**), select your `CineMatrix` GitHub repository, and deploy.
4. Render automatically runs `pip install -r backend/requirements.txt && cd frontend && npm install && npm run build` and starts `gunicorn --chdir backend app:app`.
5. Once live, open the generated `https://*.onrender.com` URL.

"""
Data Loader & Preprocessing Module for CineMatrix.
Loads tmdb_5000_movies.csv and tmdb_5000_credits.csv, cleans and merges
the datasets, computes statistical summaries, and persists cleaned records
into a local SQLite database for fast querying.
"""

import ast
import json
import os
import sqlite3
from pathlib import Path

import numpy as np
import pandas as pd


BASE_DIR = Path(__file__).resolve().parent.parent
MOVIES_CSV = BASE_DIR / "tmdb_5000_movies.csv"
CREDITS_CSV = BASE_DIR / "tmdb_5000_credits.csv"
DB_PATH = Path(__file__).resolve().parent / "cinematrix.db"


def _safe_parse_list(raw_val, key="name", limit=None):
    """Safely parse a JSON-formatted string list of dicts and extract `key`."""
    if pd.isna(raw_val) or not isinstance(raw_val, str) or not raw_val.strip():
        return []
    try:
        parsed = ast.literal_eval(raw_val)
        if not isinstance(parsed, list):
            return []
        values = [
            str(item[key]).strip()
            for item in parsed
            if isinstance(item, dict) and item.get(key)
        ]
        return values[:limit] if limit else values
    except (ValueError, SyntaxError, TypeError):
        return []


def _extract_director(raw_crew):
    """Extract the Director's name from the crew JSON column."""
    if pd.isna(raw_crew) or not isinstance(raw_crew, str) or not raw_crew.strip():
        return ""
    try:
        parsed = ast.literal_eval(raw_crew)
        if not isinstance(parsed, list):
            return ""
        for member in parsed:
            if isinstance(member, dict) and member.get("job") == "Director":
                return str(member.get("name", "")).strip()
        return ""
    except (ValueError, SyntaxError, TypeError):
        return ""


def preprocess_datasets():
    """Load, clean, merge, and enrich TMDB 5000 movies & credits datasets."""
    if not MOVIES_CSV.exists() or not CREDITS_CSV.exists():
        raise FileNotFoundError(
            f"Required CSV files not found in {BASE_DIR}: "
            "tmdb_5000_movies.csv and tmdb_5000_credits.csv"
        )

    raw_movies = pd.read_csv(MOVIES_CSV)
    raw_credits = pd.read_csv(CREDITS_CSV)

    initial_movie_rows = len(raw_movies)
    initial_credit_rows = len(raw_credits)

    # Deduplicate by movie ID while preserving distinct remakes with different IDs
    raw_movies = raw_movies.drop_duplicates(subset=["id"]).copy()
    raw_credits = raw_credits.drop_duplicates(subset=["movie_id"]).copy()

    # Numeric type conversions
    numeric_cols = ["id", "budget", "revenue", "runtime", "popularity", "vote_average", "vote_count"]
    for col in numeric_cols:
        raw_movies[col] = pd.to_numeric(raw_movies[col], errors="coerce")

    raw_credits["movie_id"] = pd.to_numeric(raw_credits["movie_id"], errors="coerce")
    raw_movies = raw_movies.dropna(subset=["id"]).copy()
    raw_credits = raw_credits.dropna(subset=["movie_id"]).copy()
    raw_movies["id"] = raw_movies["id"].astype(int)
    raw_credits["movie_id"] = raw_credits["movie_id"].astype(int)

    # Merge datasets on movie ID
    df = raw_movies.merge(
        raw_credits[["movie_id", "cast", "crew"]],
        left_on="id",
        right_on="movie_id",
        how="inner",
    )

    # Clean text fields and handle missing values
    df["title"] = df["title"].fillna(df["original_title"]).astype(str).str.strip()
    df["overview"] = df["overview"].fillna("").astype(str).str.strip()
    df["tagline"] = df["tagline"].fillna("").astype(str).str.strip()
    df["homepage"] = df["homepage"].fillna("").astype(str).str.strip()
    df["poster_url"] = (
        df["poster_url"].fillna("").astype(str).str.strip()
        if "poster_url" in df.columns
        else ""
    )
    df["original_language"] = df["original_language"].fillna("en").astype(str).str.strip()
    df["status"] = df["status"].fillna("Released").astype(str).str.strip()

    # Fill missing runtime with dataset median
    median_runtime = float(df["runtime"].median(skipna=True)) if df["runtime"].notna().any() else 100.0
    df["runtime"] = df["runtime"].fillna(median_runtime).clip(lower=0.0)
    df["budget"] = df["budget"].fillna(0).clip(lower=0)
    df["revenue"] = df["revenue"].fillna(0).clip(lower=0)
    df["popularity"] = df["popularity"].fillna(0.0).clip(lower=0.0)
    df["vote_average"] = df["vote_average"].fillna(0.0).clip(lower=0.0, upper=10.0)
    df["vote_count"] = df["vote_count"].fillna(0).clip(lower=0).astype(int)

    # Parse release_date and extract release_year
    df["release_date"] = df["release_date"].fillna("").astype(str).str.strip()
    parsed_dates = pd.to_datetime(df["release_date"], errors="coerce")
    df["release_year"] = parsed_dates.dt.year.fillna(0).astype(int)

    # Parse JSON metadata columns
    df["genres_list"] = df["genres"].apply(lambda x: _safe_parse_list(x, "name"))
    df["keywords_list"] = df["keywords"].apply(lambda x: _safe_parse_list(x, "name"))
    df["cast_list"] = df["cast"].apply(lambda x: _safe_parse_list(x, "name", limit=6))
    df["production_companies_list"] = df["production_companies"].apply(
        lambda x: _safe_parse_list(x, "name", limit=4)
    )
    df["spoken_languages_list"] = df["spoken_languages"].apply(
        lambda x: _safe_parse_list(x, "english_name", limit=3) or _safe_parse_list(x, "name", limit=3)
    )
    df["director"] = df["crew"].apply(_extract_director)

    # Clean display strings
    df["genres_str"] = df["genres_list"].apply(lambda g: ", ".join(g) if g else "Uncategorized")
    df["primary_genre"] = df["genres_list"].apply(lambda g: g[0] if g else "Uncategorized")

    # Compute IMDb/TMDB Bayesian Weighted Rating using actual dataset statistics
    # WR = (v / (v + m)) * R + (m / (v + m)) * C
    valid_votes = df[df["vote_count"] > 0]
    C = float(valid_votes["vote_average"].mean()) if len(valid_votes) > 0 else 6.0
    m = float(df["vote_count"].quantile(0.75))  # 75th percentile vote count threshold

    v = df["vote_count"].astype(float)
    R = df["vote_average"].astype(float)
    df["weighted_rating"] = np.where(
        (v + m) > 0,
        (v / (v + m)) * R + (m / (v + m)) * C,
        C,
    )

    df = df.reset_index(drop=True)

    preprocessing_summary = {
        "initial_movies_rows": int(initial_movie_rows),
        "initial_credits_rows": int(initial_credit_rows),
        "merged_rows": int(len(df)),
        "missing_release_dates": int((df["release_year"] == 0).sum()),
        "missing_overviews_filled": int((raw_movies["overview"].isna()).sum()),
        "missing_runtimes_imputed": int((raw_movies["runtime"].isna()).sum()),
        "zero_vote_movies": int((df["vote_count"] == 0).sum()),
        "uncategorized_genre_movies": int((df["genres_list"].apply(len) == 0).sum()),
        "bayesian_mean_C": round(C, 4),
        "bayesian_min_votes_m": round(m, 2),
        "unique_genres": sorted({g for gl in df["genres_list"] for g in gl}),
    }

    return df, preprocessing_summary


def save_to_sqlite(df: pd.DataFrame, summary: dict):
    """Persist cleaned movies and preprocessing metadata into SQLite."""
    conn = sqlite3.connect(DB_PATH)
    try:
        db_df = pd.DataFrame({
            "id": df["id"].astype(int),
            "title": df["title"],
            "original_title": df["original_title"],
            "overview": df["overview"],
            "tagline": df["tagline"],
            "homepage": df["homepage"],
            "poster_url": df["poster_url"],
            "original_language": df["original_language"],
            "status": df["status"],
            "release_date": df["release_date"],
            "release_year": df["release_year"].astype(int),
            "runtime": df["runtime"].astype(float),
            "budget": df["budget"].astype(float),
            "revenue": df["revenue"].astype(float),
            "popularity": df["popularity"].astype(float),
            "vote_average": df["vote_average"].astype(float),
            "vote_count": df["vote_count"].astype(int),
            "weighted_rating": df["weighted_rating"].astype(float),
            "director": df["director"],
            "primary_genre": df["primary_genre"],
            "genres_str": df["genres_str"],
            "genres_json": df["genres_list"].apply(json.dumps),
            "keywords_json": df["keywords_list"].apply(json.dumps),
            "cast_json": df["cast_list"].apply(json.dumps),
            "companies_json": df["production_companies_list"].apply(json.dumps),
            "languages_json": df["spoken_languages_list"].apply(json.dumps),
        })
        db_df.to_sql("movies", conn, if_exists="replace", index=False)

        meta_df = pd.DataFrame([{"key": "preprocessing_summary", "value": json.dumps(summary)}])
        meta_df.to_sql("metadata", conn, if_exists="replace", index=False)
        conn.execute("CREATE INDEX IF NOT EXISTS idx_movies_id ON movies(id)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_movies_title ON movies(title)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_movies_year ON movies(release_year)")
        conn.commit()
    finally:
        conn.close()


def load_data():
    """Load preprocessed data from SQLite if fresh, otherwise run preprocessing and save."""
    csv_mtime = max(MOVIES_CSV.stat().st_mtime, CREDITS_CSV.stat().st_mtime)
    if DB_PATH.exists() and DB_PATH.stat().st_mtime >= csv_mtime:
        try:
            conn = sqlite3.connect(DB_PATH)
            df = pd.read_sql_query("SELECT * FROM movies", conn)
            meta_row = conn.execute(
                "SELECT value FROM metadata WHERE key = 'preprocessing_summary'"
            ).fetchone()
            conn.close()
            if len(df) > 0 and meta_row:
                df["genres_list"] = df["genres_json"].apply(json.loads)
                df["keywords_list"] = df["keywords_json"].apply(json.loads)
                df["cast_list"] = df["cast_json"].apply(json.loads)
                df["production_companies_list"] = df["companies_json"].apply(json.loads)
                df["spoken_languages_list"] = df["languages_json"].apply(json.loads)
                summary = json.loads(meta_row[0])
                return df, summary
        except Exception:
            pass

    df, summary = preprocess_datasets()
    save_to_sqlite(df, summary)
    return df, summary

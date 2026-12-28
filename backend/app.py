"""
CineMatrix Flask REST API Server.
Connects preprocessing, linear algebra matrix/eigenvalue engines,
dynamic ranking, and content-based recommendations to the React frontend.
"""

from collections import Counter
import os
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
import numpy as np

from data_loader import load_data
from matrix_engine import MatrixEngine
from ranking_engine import RankingEngine
from recommendation_engine import RecommendationEngine

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"

app = Flask(__name__, static_folder=str(FRONTEND_DIST), static_url_path="")
CORS(app)

# Initialize data and mathematical engines at startup
df, preprocessing_summary = load_data()
unique_genres = preprocessing_summary["unique_genres"]
matrix_engine = MatrixEngine(df, unique_genres)
ranking_engine = RankingEngine(df, matrix_engine)
recommendation_engine = RecommendationEngine(df, ranking_engine)

# Precompute default global ranks for fast detail lookups
_default_ranks = ranking_engine.compute_rankings(
    w_eigen=0.30, w_rating=0.40, w_popularity=0.30, page=1, per_page=len(df)
)
_id_to_default_rank = {item["id"]: item["rank"] for item in _default_ranks["items"]}


def _serialize_movie_summary(idx):
    row = df.iloc[idx]
    mid = int(row["id"])
    return {
        "id": mid,
        "title": row["title"],
        "release_date": row["release_date"],
        "release_year": int(row["release_year"]),
        "genres": row["genres_list"],
        "genres_str": row["genres_str"],
        "primary_genre": row["primary_genre"],
        "keywords": row["keywords_list"][:10],
        "cast": row["cast_list"][:5],
        "director": row["director"],
        "overview": row["overview"],
        "tagline": row["tagline"],
        "homepage": row["homepage"],
        "poster_url": row.get("poster_url", ""),
        "runtime": round(float(row["runtime"]), 1),
        "budget": int(row["budget"]),
        "revenue": int(row["revenue"]),
        "vote_average": round(float(row["vote_average"]), 2),
        "vote_count": int(row["vote_count"]),
        "weighted_rating": round(float(row["weighted_rating"]), 3),
        "popularity": round(float(row["popularity"]), 2),
        "eigen_score": round(float(ranking_engine.eigen_scores[idx]), 4),
        "rating_norm": round(float(ranking_engine.rating_scores[idx]), 4),
        "popularity_norm": round(float(ranking_engine.popularity_scores[idx]), 4),
        "default_rank": _id_to_default_rank.get(mid, idx + 1),
    }


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "movies_loaded": len(df),
        "genres_count": len(unique_genres),
    })


@app.route("/api/dashboard", methods=["GET"])
def get_dashboard():
    valid_rated = df[df["vote_count"] > 0]
    avg_rating = float(valid_rated["vote_average"].mean()) if len(valid_rated) > 0 else 0.0

    # Most popular movies (top 5)
    pop_indices = df.sort_values("popularity", ascending=False).head(5).index.tolist()
    most_popular = [_serialize_movie_summary(i) for i in pop_indices]

    # Highest rated movies (with >= 200 votes so single-vote outliers don't distort)
    hr_df = df[df["vote_count"] >= 200].sort_values(
        ["vote_average", "vote_count"], ascending=False
    )
    highest_rated = [_serialize_movie_summary(i) for i in hr_df.head(5).index.tolist()]

    # Top 5 ranked movies using default CineMatrix weights (0.30, 0.40, 0.30)
    top5_ranked = _default_ranks["items"][:5]

    # Genre distribution across all movies
    genre_counter = Counter()
    genre_rating_sums = Counter()
    for _, row in df.iterrows():
        for g in row["genres_list"]:
            genre_counter[g] += 1
            genre_rating_sums[g] += float(row["vote_average"])

    genre_distribution = [
        {
            "genre": g,
            "count": count,
            "avg_rating": round(genre_rating_sums[g] / count, 2) if count else 0.0,
        }
        for g, count in genre_counter.most_common()
    ]

    # Rating distribution histogram (bins 0-1, 1-2, ..., 9-10)
    bins = np.arange(0, 11, 1)
    hist_counts, _ = np.histogram(df["vote_average"].values, bins=bins)
    rating_distribution = [
        {"range": f"{int(bins[i])}-{int(bins[i+1])}", "count": int(hist_counts[i])}
        for i in range(len(hist_counts))
    ]

    # Rating vs Popularity scatter sample (top 80 popular + 40 diverse mid-tier for clean chart)
    top_sample = df.sort_values("popularity", ascending=False).head(80).index.tolist()
    mid_sample = df[df["vote_count"] >= 50].sample(
        n=min(40, len(df[df["vote_count"] >= 50])), random_state=42
    ).index.tolist()
    scatter_indices = list(dict.fromkeys(top_sample + mid_sample))
    rating_popularity_scatter = [
        {
            "id": int(df.iloc[i]["id"]),
            "title": df.iloc[i]["title"],
            "vote_average": round(float(df.iloc[i]["vote_average"]), 2),
            "popularity": round(float(df.iloc[i]["popularity"]), 2),
            "eigen_score": round(float(ranking_engine.eigen_scores[i]), 4),
            "genre": df.iloc[i]["primary_genre"],
        }
        for i in scatter_indices
    ]

    # Movies per decade
    decades = Counter()
    for y in df["release_year"]:
        if y > 0:
            decades[(y // 10) * 10] += 1
    decade_distribution = [
        {"decade": f"{dec}s", "count": decades[dec]} for dec in sorted(decades.keys())
    ]

    valid_years = df[df["release_year"] > 0]["release_year"]

    return jsonify({
        "kpis": {
            "total_movies": int(len(df)),
            "average_rating": round(avg_rating, 2),
            "total_genres": int(len(unique_genres)),
            "total_votes": int(df["vote_count"].sum()),
            "global_dominant_eigenvalue": round(matrix_engine.global_lambda1, 4),
            "year_range": [int(valid_years.min()), int(valid_years.max())],
        },
        "most_popular": most_popular,
        "highest_rated": highest_rated,
        "top_5_ranked": top5_ranked,
        "genre_distribution": genre_distribution,
        "rating_distribution": rating_distribution,
        "rating_popularity_scatter": rating_popularity_scatter,
        "decade_distribution": decade_distribution,
    })


@app.route("/api/movies", methods=["GET"])
def list_movies():
    search = request.args.get("search", "").strip()
    genre = request.args.get("genre", "All").strip()
    min_rating = float(request.args.get("min_rating", 0) or 0)
    min_year = int(request.args.get("min_year", 0) or 0)
    max_year = int(request.args.get("max_year", 9999) or 9999)
    sort_by = request.args.get("sort_by", "popularity").strip()
    order = request.args.get("order", "desc").strip().lower()
    page = max(1, int(request.args.get("page", 1) or 1))
    per_page = max(1, min(int(request.args.get("per_page", 24) or 24), 100))

    work = df.copy()
    work["eigen_score"] = ranking_engine.eigen_scores

    if search:
        q = search.lower()
        work = work[
            work["title"].str.lower().str.contains(q, na=False)
            | work["director"].str.lower().str.contains(q, na=False)
        ]
    if genre and genre != "All":
        work = work[work["genres_list"].apply(lambda gl: genre in gl)]
    if min_rating > 0:
        work = work[work["vote_average"] >= min_rating]
    if min_year > 0:
        work = work[work["release_year"] >= min_year]
    if max_year < 9999:
        work = work[(work["release_year"] > 0) & (work["release_year"] <= max_year)]

    allowed_sorts = {
        "popularity",
        "vote_average",
        "weighted_rating",
        "eigen_score",
        "release_year",
        "vote_count",
        "title",
    }
    if sort_by not in allowed_sorts:
        sort_by = "popularity"

    ascending = order == "asc"
    work = work.sort_values(sort_by, ascending=ascending)

    total = len(work)
    start = (page - 1) * per_page
    end = start + per_page
    indices = work.iloc[start:end].index.tolist()

    return jsonify({
        "total": int(total),
        "page": page,
        "per_page": per_page,
        "total_pages": max(1, (total + per_page - 1) // per_page),
        "items": [_serialize_movie_summary(i) for i in indices],
    })


@app.route("/api/movies/options", methods=["GET"])
def movie_options():
    """Searchable lightweight movie list for dropdowns and multi-select pickers."""
    q = request.args.get("q", "").strip().lower()
    limit = max(10, min(int(request.args.get("limit", 40) or 40), 200))

    work = df
    if q:
        work = work[work["title"].str.lower().str.contains(q, na=False)]
    work = work.sort_values("popularity", ascending=False).head(limit)

    return jsonify({
        "options": [
            {
                "id": int(row["id"]),
                "title": row["title"],
                "release_year": int(row["release_year"]),
                "genres": row["genres_list"],
                "poster_url": row.get("poster_url", ""),
                "vote_average": round(float(row["vote_average"]), 2),
                "popularity": round(float(row["popularity"]), 2),
            }
            for _, row in work.iterrows()
        ]
    })


@app.route("/api/movies/<int:movie_id>", methods=["GET"])
def get_movie_detail(movie_id):
    if movie_id not in matrix_engine.id_to_idx:
        return jsonify({"error": f"Movie with ID {movie_id} not found"}), 404
    idx = matrix_engine.id_to_idx[movie_id]
    row = df.iloc[idx]
    detail = _serialize_movie_summary(idx)
    detail["production_companies"] = row["production_companies_list"]
    detail["spoken_languages"] = row["spoken_languages_list"]
    detail["original_language"] = row.get("original_language", "en")
    detail["status"] = row.get("status", "Released")
    detail["keywords"] = row["keywords_list"]
    detail["cast"] = row["cast_list"]
    return jsonify(detail)


@app.route("/api/matrix/analysis", methods=["GET", "POST"])
def matrix_analysis():
    payload = request.get_json(silent=True) or {} if request.method == "POST" else {}
    raw_ids = payload.get("movie_ids") or request.args.get("movie_ids", "")
    if isinstance(raw_ids, str) and raw_ids.strip():
        movie_ids = [int(x) for x in raw_ids.split(",") if x.strip().isdigit()]
    elif isinstance(raw_ids, list):
        movie_ids = [int(x) for x in raw_ids if str(x).isdigit()]
    else:
        movie_ids = None

    preset = payload.get("preset") or request.args.get("preset", "top_popular")
    genre = payload.get("genre") or request.args.get("genre", "All")
    limit = int(payload.get("limit") or request.args.get("limit", 10) or 10)

    result = matrix_engine.get_subset_matrix_analysis(
        movie_ids=movie_ids, preset=preset, genre=genre, limit=limit
    )
    return jsonify(result)


@app.route("/api/eigen/analysis", methods=["GET", "POST"])
def eigen_analysis():
    payload = request.get_json(silent=True) or {} if request.method == "POST" else {}
    raw_ids = payload.get("movie_ids") or request.args.get("movie_ids", "")
    if isinstance(raw_ids, str) and raw_ids.strip():
        movie_ids = [int(x) for x in raw_ids.split(",") if x.strip().isdigit()]
    elif isinstance(raw_ids, list):
        movie_ids = [int(x) for x in raw_ids if str(x).isdigit()]
    else:
        movie_ids = None

    preset = payload.get("preset") or request.args.get("preset", "top_popular")
    genre = payload.get("genre") or request.args.get("genre", "All")
    limit = int(payload.get("limit") or request.args.get("limit", 8) or 8)
    matrix_mode = payload.get("matrix_mode") or request.args.get("matrix_mode", "similarity")

    result = matrix_engine.analyze_subset_eigen(
        movie_ids=movie_ids,
        preset=preset,
        genre=genre,
        limit=limit,
        matrix_mode=matrix_mode,
    )
    return jsonify(result)


@app.route("/api/rankings", methods=["GET", "POST"])
def rankings():
    payload = request.get_json(silent=True) or {} if request.method == "POST" else {}
    w_eigen = float(payload.get("w_eigen", request.args.get("w_eigen", 0.30)))
    w_rating = float(payload.get("w_rating", request.args.get("w_rating", 0.40)))
    w_popularity = float(payload.get("w_popularity", request.args.get("w_popularity", 0.30)))
    genre = payload.get("genre", request.args.get("genre", "All"))
    min_rating = float(payload.get("min_rating", request.args.get("min_rating", 0) or 0))
    min_year = int(payload.get("min_year", request.args.get("min_year", 0) or 0))
    max_year = int(payload.get("max_year", request.args.get("max_year", 9999) or 9999))
    search = str(payload.get("search", request.args.get("search", "")) or "")
    page = int(payload.get("page", request.args.get("page", 1) or 1))
    per_page = int(payload.get("per_page", request.args.get("per_page", 25) or 25))

    result = ranking_engine.compute_rankings(
        w_eigen=w_eigen,
        w_rating=w_rating,
        w_popularity=w_popularity,
        genre=genre,
        min_rating=min_rating,
        min_year=min_year,
        max_year=max_year,
        search=search,
        page=page,
        per_page=per_page,
    )
    return jsonify(result)


@app.route("/api/recommendations/<int:movie_id>", methods=["GET"])
def recommendations(movie_id):
    top_n = int(request.args.get("top_n", 5) or 5)
    result = recommendation_engine.recommend(movie_id=movie_id, top_n=top_n)
    if result is None:
        return jsonify({"error": f"Movie with ID {movie_id} not found"}), 404
    return jsonify(result)


@app.route("/api/compare", methods=["GET", "POST"])
def compare_movies():
    payload = request.get_json(silent=True) or {} if request.method == "POST" else {}
    raw_ids = payload.get("movie_ids") or request.args.get("ids", "")
    if isinstance(raw_ids, str) and raw_ids.strip():
        movie_ids = [int(x) for x in raw_ids.split(",") if x.strip().isdigit()]
    elif isinstance(raw_ids, list):
        movie_ids = [int(x) for x in raw_ids if str(x).isdigit()]
    else:
        return jsonify({"error": "Please provide at least 2 movie IDs to compare."}), 400

    # Deduplicate preserving order
    unique_ids = []
    seen = set()
    for mid in movie_ids:
        if mid in matrix_engine.id_to_idx and mid not in seen:
            seen.add(mid)
            unique_ids.append(mid)

    if len(unique_ids) < 2:
        return jsonify({"error": "At least 2 valid movie IDs are required for comparison."}), 400

    unique_ids = unique_ids[:6]
    indices = [matrix_engine.id_to_idx[mid] for mid in unique_ids]
    movies = [_serialize_movie_summary(i) for i in indices]

    # Pairwise feature similarity among compared movies
    F_norm = matrix_engine.feature_matrix_norm[indices]
    sim_matrix = np.clip(F_norm @ F_norm.T, 0.0, 1.0)
    sim_matrix = 0.5 * (sim_matrix + sim_matrix.T)

    # Radar comparison metrics normalized 0-100 across the catalog
    max_runtime = max(float(df["runtime"].max()), 1.0)
    max_budget = max(float(df["budget"].max()), 1.0)
    max_revenue = max(float(df["revenue"].max()), 1.0)

    for m, idx in zip(movies, indices):
        m["default_score"] = round(
            0.30 * m["eigen_score"] + 0.40 * m["rating_norm"] + 0.30 * m["popularity_norm"],
            4,
        )
        m["radar"] = {
            "Rating": round(m["vote_average"] * 10, 1),
            "Popularity": round(m["popularity_norm"] * 100, 1),
            "Eigenvector": round(m["eigen_score"] * 100, 1),
            "Runtime": round(min(100.0, (m["runtime"] / max_runtime) * 100), 1),
            "Box Office": round(
                min(100.0, (np.log1p(m["revenue"]) / np.log1p(max_revenue)) * 100), 1
            ),
            "Budget": round(
                min(100.0, (np.log1p(m["budget"]) / np.log1p(max_budget)) * 100), 1
            ),
        }

    return jsonify({
        "movies": movies,
        "similarity_matrix": np.round(sim_matrix, 4).tolist(),
    })


@app.route("/api/dataset/info", methods=["GET"])
def dataset_info():
    valid_years = df[df["release_year"] > 0]["release_year"]
    return jsonify({
        "preprocessing": preprocessing_summary,
        "matrix_dimensions": {
            "rows_movies": int(matrix_engine.feature_matrix.shape[0]),
            "cols_features": int(matrix_engine.feature_matrix.shape[1]),
            "genre_features": len(unique_genres),
            "keyword_tfidf_features": int(matrix_engine.feature_matrix.shape[1] - len(unique_genres) - 5),
            "numeric_features": 5,
            "global_dominant_eigenvalue": round(matrix_engine.global_lambda1, 4),
        },
        "filters": {
            "genres": ["All"] + unique_genres,
            "min_year": int(valid_years.min()),
            "max_year": int(valid_years.max()),
        },
        "columns": [
            {"name": "id", "source": "tmdb_5000_movies.csv", "role": "Primary key merged with credits movie_id"},
            {"name": "title", "source": "tmdb_5000_movies.csv", "role": "Cleaned display movie title"},
            {"name": "genres", "source": "tmdb_5000_movies.csv", "role": "JSON parsed into 20 multi-hot feature columns"},
            {"name": "keywords", "source": "tmdb_5000_movies.csv", "role": "JSON parsed into TF-IDF feature vectors"},
            {"name": "vote_average & vote_count", "source": "tmdb_5000_movies.csv", "role": "Rating metrics & Bayesian weighted rating"},
            {"name": "popularity", "source": "tmdb_5000_movies.csv", "role": "Log-normalized popularity metric"},
            {"name": "release_date & runtime", "source": "tmdb_5000_movies.csv", "role": "Temporal & duration metadata features"},
            {"name": "budget & revenue", "source": "tmdb_5000_movies.csv", "role": "Financial scale metadata"},
            {"name": "cast & crew", "source": "tmdb_5000_credits.csv", "role": "Top 6 actors & Director extracted for content similarity"},
        ],
    })


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    if path.startswith("api/"):
        return jsonify({"error": "API endpoint not found"}), 404
    if FRONTEND_DIST.exists():
        target = FRONTEND_DIST / path
        if path and target.is_file():
            return send_from_directory(FRONTEND_DIST, path)
        return send_from_directory(FRONTEND_DIST, "index.html")
    return jsonify({"message": "CineMatrix API running. Start frontend or run npm run build."})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    host = "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1"
    app.run(host=host, port=port, debug=False)

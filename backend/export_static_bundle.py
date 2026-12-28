"""
Exports the preprocessed 100-movie dataset, feature matrices, global eigen scores,
dashboard analytics, and recommendation similarity matrix computed by Python
into frontend/public/data/cinematrix_bundle.json so the app can also run
stand-alone on GitHub Pages when no Flask server is present.
"""

import json
from pathlib import Path
import numpy as np

import app as backend_app


def export_bundle():
    df = backend_app.df
    me = backend_app.matrix_engine
    re = backend_app.ranking_engine
    rec_eng = backend_app.recommendation_engine

    # Reuse exact Flask responses for static endpoints
    client = backend_app.app.test_client()
    dashboard_data = json.loads(client.get("/api/dashboard").data)
    dataset_info = json.loads(client.get("/api/dataset/info").data)

    movies = []
    for idx in range(len(df)):
        m = backend_app._serialize_movie_summary(idx)
        row = df.iloc[idx]
        m["production_companies"] = row["production_companies_list"]
        m["spoken_languages"] = row["spoken_languages_list"]
        m["original_language"] = row.get("original_language", "en")
        m["status"] = row.get("status", "Released")
        m["keywords"] = row["keywords_list"]
        m["cast"] = row["cast_list"]
        movies.append(m)

    # Full 100 x 125 feature matrices (rounded to 4 decimals for compact JSON)
    F = np.round(me.feature_matrix, 4).tolist()
    F_norm = np.round(me.feature_matrix_norm, 6).tolist()

    # Precomputed 100 x 100 content recommendation similarity matrix
    rec_sim = (rec_eng.content_matrix @ rec_eng.content_matrix.T).toarray()
    rec_sim = np.round(np.clip(rec_sim, 0.0, 1.0), 4).tolist()

    bundle = {
        "dashboard": dashboard_data,
        "dataset_info": dataset_info,
        "movies": movies,
        "feature_names": me.feature_names,
        "feature_matrix": F,
        "feature_matrix_norm": F_norm,
        "rec_similarity_matrix": rec_sim,
        "global_dominant_eigenvalue": round(float(me.global_lambda1), 4),
    }

    out_path = (
        Path(__file__).resolve().parent.parent
        / "frontend"
        / "public"
        / "data"
        / "cinematrix_bundle.json"
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(bundle, separators=(",", ":")), encoding="utf-8")
    size_kb = round(out_path.stat().st_size / 1024, 1)
    print(f"Exported {len(movies)} movies to {out_path} ({size_kb} KB)")


if __name__ == "__main__":
    export_bundle()

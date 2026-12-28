"""
Movie Ranking Engine for CineMatrix.

Clearly distinguishes:
1. Eigenvector Importance Score (structural centrality from Perron-Frobenius dominant eigenvector)
2. Normalized Quality Rating (Bayesian weighted rating normalized to [0, 1])
3. Normalized Popularity (log-scaled Min-Max normalized to [0, 1])
4. Final Weighted Ranking Score = w_e * EigenScore + w_r * RatingScore + w_p * PopularityScore
"""

import numpy as np


class RankingEngine:
    def __init__(self, df, matrix_engine):
        self.df = df
        self.matrix_engine = matrix_engine

        # Precompute normalized components in [0, 1]
        self.eigen_scores = matrix_engine.global_eigen_score.copy()

        # Bayesian weighted rating scaled to [0, 1] via Min-Max
        wr = df["weighted_rating"].values.astype(np.float64)
        wr_min, wr_max = float(wr.min()), float(wr.max())
        self.rating_scores = (wr - wr_min) / (wr_max - wr_min + 1e-12)

        # Log-popularity scaled to [0, 1] via Min-Max
        pop_log = np.log1p(df["popularity"].values.astype(np.float64))
        pop_min, pop_max = float(pop_log.min()), float(pop_log.max())
        self.popularity_scores = (pop_log - pop_min) / (pop_max - pop_min + 1e-12)

    def compute_rankings(
        self,
        w_eigen=0.30,
        w_rating=0.40,
        w_popularity=0.30,
        genre=None,
        min_rating=0.0,
        min_year=0,
        max_year=9999,
        search="",
        page=1,
        per_page=25,
    ):
        """Calculate dynamic weighted rankings and return paginated results + chart summary."""
        w_e = max(0.0, float(w_eigen))
        w_r = max(0.0, float(w_rating))
        w_p = max(0.0, float(w_popularity))
        w_sum = w_e + w_r + w_p
        if w_sum <= 1e-9:
            w_e, w_r, w_p = 0.30, 0.40, 0.30
            w_sum = 1.0

        nw_e = w_e / w_sum
        nw_r = w_r / w_sum
        nw_p = w_p / w_sum

        final_scores = (
            nw_e * self.eigen_scores
            + nw_r * self.rating_scores
            + nw_p * self.popularity_scores
        )

        work = self.df.copy()
        work["eigen_score"] = self.eigen_scores
        work["rating_norm"] = self.rating_scores
        work["popularity_norm"] = self.popularity_scores
        work["final_score"] = final_scores

        # Global rank across all movies before filtering
        work = work.sort_values("final_score", ascending=False).reset_index(drop=True)
        work["global_rank"] = np.arange(1, len(work) + 1)

        # Apply optional filters
        filtered = work
        if genre and genre != "All":
            filtered = filtered[filtered["genres_list"].apply(lambda gl: genre in gl)]
        if min_rating and float(min_rating) > 0:
            filtered = filtered[filtered["vote_average"] >= float(min_rating)]
        if min_year and int(min_year) > 0:
            filtered = filtered[filtered["release_year"] >= int(min_year)]
        if max_year and int(max_year) < 9999:
            filtered = filtered[
                (filtered["release_year"] > 0) & (filtered["release_year"] <= int(max_year))
            ]
        if search and search.strip():
            q = search.strip().lower()
            filtered = filtered[filtered["title"].str.lower().str.contains(q, na=False)]

        total_filtered = len(filtered)
        page = max(1, int(page))
        per_page = max(5, min(int(per_page), 100))
        start = (page - 1) * per_page
        end = start + per_page
        page_df = filtered.iloc[start:end]

        def row_to_dict(row, filtered_rank):
            return {
                "rank": int(row["global_rank"]),
                "filtered_rank": int(filtered_rank),
                "id": int(row["id"]),
                "title": row["title"],
                "release_year": int(row["release_year"]),
                "genres": row["genres_list"],
                "poster_url": row.get("poster_url", ""),
                "vote_average": round(float(row["vote_average"]), 2),
                "vote_count": int(row["vote_count"]),
                "weighted_rating": round(float(row["weighted_rating"]), 3),
                "popularity": round(float(row["popularity"]), 2),
                "eigen_score": round(float(row["eigen_score"]), 4),
                "rating_norm": round(float(row["rating_norm"]), 4),
                "popularity_norm": round(float(row["popularity_norm"]), 4),
                "final_score": round(float(row["final_score"]), 4),
                "eigen_contribution": round(float(nw_e * row["eigen_score"]), 4),
                "rating_contribution": round(float(nw_r * row["rating_norm"]), 4),
                "popularity_contribution": round(float(nw_p * row["popularity_norm"]), 4),
            }

        items = [
            row_to_dict(row, start + idx + 1)
            for idx, (_, row) in enumerate(page_df.iterrows())
        ]

        top_10_chart = [
            row_to_dict(row, idx + 1)
            for idx, (_, row) in enumerate(filtered.head(10).iterrows())
        ]

        return {
            "weights": {
                "raw": {"eigen": w_e, "rating": w_r, "popularity": w_p},
                "normalized": {
                    "eigen": round(nw_e, 4),
                    "rating": round(nw_r, 4),
                    "popularity": round(nw_p, 4),
                },
            },
            "total": int(total_filtered),
            "page": page,
            "per_page": per_page,
            "total_pages": max(1, (total_filtered + per_page - 1) // per_page),
            "items": items,
            "top_10_chart": top_10_chart,
        }

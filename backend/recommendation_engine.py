"""
Content-Based Movie Recommendation Engine for CineMatrix.

Constructs a weighted, L2-normalized multi-field content matrix combining:
- Genres (binary/TF-IDF, weight 0.35)
- Keywords (TF-IDF, weight 0.30)
- Top Cast & Director (TF-IDF, weight 0.20)
- Overview text (TF-IDF, weight 0.15)

Computes Cosine Similarity against the entire catalog and generates
transparent feature-level explanations for each recommendation.
"""

import numpy as np
from scipy.sparse import hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import normalize


class RecommendationEngine:
    def __init__(self, df, ranking_engine):
        self.df = df
        self.ranking_engine = ranking_engine
        self.id_to_idx = {int(mid): idx for idx, mid in enumerate(df["id"].astype(int))}
        self.content_matrix = self._build_content_matrix()

    def _build_content_matrix(self):
        """Build a weighted multi-block sparse content matrix and L2-normalize."""
        genre_docs = [
            " ".join(g.lower().replace(" ", "_") for g in gl) for gl in self.df["genres_list"]
        ]
        kw_docs = [
            " ".join(k.lower().replace(" ", "_") for k in kl) for kl in self.df["keywords_list"]
        ]
        people_docs = []
        for _, row in self.df.iterrows():
            cast_tokens = [c.lower().replace(" ", "_") for c in row["cast_list"][:5]]
            director_tok = row["director"].lower().replace(" ", "_") if row["director"] else ""
            # Emphasize director slightly within the people block
            tokens = cast_tokens + ([director_tok, director_tok] if director_tok else [])
            people_docs.append(" ".join(tokens))

        overview_docs = [ov.lower() for ov in self.df["overview"]]

        v_genre = TfidfVectorizer(token_pattern=r"(?u)\b\w+\b")
        v_kw = TfidfVectorizer(min_df=2, max_features=4000, token_pattern=r"(?u)\b\w+\b")
        v_people = TfidfVectorizer(min_df=2, max_features=4000, token_pattern=r"(?u)\b\w+\b")
        v_ov = TfidfVectorizer(min_df=2, max_features=5000, stop_words="english")

        m_genre = normalize(v_genre.fit_transform(genre_docs), norm="l2", axis=1) * 0.35
        m_kw = normalize(v_kw.fit_transform(kw_docs), norm="l2", axis=1) * 0.30
        m_people = normalize(v_people.fit_transform(people_docs), norm="l2", axis=1) * 0.20
        m_ov = normalize(v_ov.fit_transform(overview_docs), norm="l2", axis=1) * 0.15

        combined = hstack([m_genre, m_kw, m_people, m_ov]).tocsr()
        return normalize(combined, norm="l2", axis=1)

    def recommend(self, movie_id, top_n=5):
        """Return top_n content-similar movies with transparent explanations."""
        movie_id = int(movie_id)
        if movie_id not in self.id_to_idx:
            return None

        top_n = max(1, min(int(top_n or 5), 20))
        q_idx = self.id_to_idx[movie_id]
        q_row = self.df.iloc[q_idx]

        # Cosine similarity with all movies (sparse dot product)
        sims = (self.content_matrix[q_idx] @ self.content_matrix.T).toarray().ravel()
        sims[q_idx] = -1.0  # exclude query movie itself

        top_indices = np.argsort(sims)[::-1][:top_n]

        q_genres = set(q_row["genres_list"])
        q_keywords = set(k.lower() for k in q_row["keywords_list"])
        q_cast = set(q_row["cast_list"])
        q_director = q_row["director"].strip()

        recommendations = []
        for rank_i, idx in enumerate(top_indices, start=1):
            rec_row = self.df.iloc[idx]
            sim_score = float(max(0.0, sims[idx]))

            rec_genres = set(rec_row["genres_list"])
            rec_keywords = set(k.lower() for k in rec_row["keywords_list"])
            rec_cast = set(rec_row["cast_list"])
            rec_director = rec_row["director"].strip()

            shared_genres = sorted(q_genres & rec_genres)
            shared_keywords = sorted(q_keywords & rec_keywords)[:6]
            shared_cast = sorted(q_cast & rec_cast)[:4]
            same_director = bool(q_director and rec_director and q_director == rec_director)

            reasons = []
            if shared_genres:
                reasons.append(f"Shares genre(s): {', '.join(shared_genres)}")
            if same_director:
                reasons.append(f"Same director: {q_director}")
            if shared_cast:
                reasons.append(f"Shared cast: {', '.join(shared_cast)}")
            if shared_keywords:
                reasons.append(f"Matching themes/keywords: {', '.join(shared_keywords)}")
            if not reasons:
                reasons.append("Similar narrative tone and plot vocabulary in movie overview.")

            recommendations.append({
                "rank": rank_i,
                "id": int(rec_row["id"]),
                "title": rec_row["title"],
                "release_year": int(rec_row["release_year"]),
                "release_date": rec_row["release_date"],
                "genres": rec_row["genres_list"],
                "keywords": rec_row["keywords_list"][:8],
                "director": rec_director,
                "cast": rec_row["cast_list"][:5],
                "overview": rec_row["overview"],
                "tagline": rec_row["tagline"],
                "poster_url": rec_row.get("poster_url", ""),
                "vote_average": round(float(rec_row["vote_average"]), 2),
                "vote_count": int(rec_row["vote_count"]),
                "popularity": round(float(rec_row["popularity"]), 2),
                "eigen_score": round(float(self.ranking_engine.eigen_scores[idx]), 4),
                "similarity_score": round(sim_score, 4),
                "similarity_pct": round(sim_score * 100, 1),
                "explanation": {
                    "shared_genres": shared_genres,
                    "shared_keywords": shared_keywords,
                    "shared_cast": shared_cast,
                    "same_director": same_director,
                    "summary": " • ".join(reasons),
                },
            })

        return {
            "source_movie": {
                "id": int(q_row["id"]),
                "title": q_row["title"],
                "release_year": int(q_row["release_year"]),
                "genres": q_row["genres_list"],
                "keywords": q_row["keywords_list"][:10],
                "director": q_director,
                "cast": q_row["cast_list"][:5],
                "overview": q_row["overview"],
                "tagline": q_row["tagline"],
                "poster_url": q_row.get("poster_url", ""),
                "vote_average": round(float(q_row["vote_average"]), 2),
                "vote_count": int(q_row["vote_count"]),
                "popularity": round(float(q_row["popularity"]), 2),
                "eigen_score": round(float(self.ranking_engine.eigen_scores[q_idx]), 4),
            },
            "recommendations": recommendations,
        }

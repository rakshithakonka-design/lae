"""
Matrix & Eigenvalue Engine for CineMatrix (LAE Module 6).

Constructs:
1. Normalized Movie Feature Matrix F (genres, keyword TF-IDF, normalized numeric metadata)
2. Cosine Similarity Matrix S = F_norm @ F_norm.T
3. Symmetric Relationship Matrix R (S or S - I)
4. Global Dominant Eigenpair via memory-efficient LinearOperator + scipy.sparse.linalg.eigsh
5. Exact Subset Eigen-decomposition via scipy.linalg.eigh + Power Iteration verification
"""

import numpy as np
from scipy.linalg import eigh
from scipy.sparse.linalg import LinearOperator, eigsh
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import MinMaxScaler, normalize


class _SymmetricSimilarityOperator(LinearOperator):
    """Memory-efficient linear operator for S * v = F_norm @ (F_norm.T @ v)."""

    def __init__(self, F_norm):
        n = F_norm.shape[0]
        super().__init__(dtype=np.dtype(np.float64), shape=(n, n))
        self._F = F_norm

    def _matvec(self, x):
        return self._F @ (self._F.T @ x)

    def _rmatvec(self, x):
        return self._F @ (self._F.T @ x)


class MatrixEngine:
    def __init__(self, df, unique_genres):
        self.df = df
        self.n_movies = len(df)
        self.unique_genres = list(unique_genres)
        self.id_to_idx = {int(mid): idx for idx, mid in enumerate(df["id"].astype(int))}

        self.feature_names = []
        self.feature_matrix = None
        self.feature_matrix_norm = None

        self.global_lambda1 = 0.0
        self.global_v1_raw = None
        self.global_v1_l1 = None
        self.global_eigen_score = None

        self._build_feature_matrix()
        self._compute_global_eigenvector()

    def _build_feature_matrix(self):
        """Construct the normalized Movie Feature Matrix F."""
        # 1. Multi-hot Genre Matrix (20 genres)
        genre_idx = {g: i for i, g in enumerate(self.unique_genres)}
        genre_mat = np.zeros((self.n_movies, len(self.unique_genres)), dtype=np.float64)
        for row_i, glist in enumerate(self.df["genres_list"]):
            for g in glist:
                if g in genre_idx:
                    genre_mat[row_i, genre_idx[g]] = 1.0
        genre_cols = [f"Genre: {g}" for g in self.unique_genres]

        # 2. Top-100 Keyword TF-IDF Matrix
        kw_docs = [
            " ".join(kw.lower().replace(" ", "_") for kw in klist)
            for klist in self.df["keywords_list"]
        ]
        tfidf = TfidfVectorizer(max_features=100, token_pattern=r"(?u)\b\w+\b")
        kw_mat = tfidf.fit_transform(kw_docs).toarray()
        kw_terms = tfidf.get_feature_names_out()
        kw_cols = [f"KW: {t.replace('_', ' ')}" for t in kw_terms]

        # 3. Normalized Numeric Metadata Features (Min-Max to [0, 1])
        valid_years = self.df["release_year"].replace(0, np.nan)
        year_median = valid_years.median() if valid_years.notna().any() else 2000.0
        years_filled = valid_years.fillna(year_median).values.reshape(-1, 1)

        raw_num = np.column_stack([
            self.df["vote_average"].values / 10.0,
            np.log1p(self.df["popularity"].values),
            np.log1p(self.df["vote_count"].values),
            years_filled.ravel(),
            self.df["runtime"].values,
        ])
        scaler = MinMaxScaler()
        num_scaled = scaler.fit_transform(raw_num)
        num_cols = [
            "Num: Rating",
            "Num: Popularity (log)",
            "Num: Vote Count (log)",
            "Num: Release Year",
            "Num: Runtime",
        ]

        # Weight blocks cleanly so content structure & metadata both contribute
        self.feature_matrix = np.hstack([
            genre_mat * 1.0,
            kw_mat * 0.85,
            num_scaled * 0.65,
        ])
        self.feature_names = genre_cols + kw_cols + num_cols

        # L2-normalize each movie vector so dot product equals cosine similarity
        self.feature_matrix_norm = normalize(self.feature_matrix, norm="l2", axis=1)

    def _compute_global_eigenvector(self):
        """
        Compute the dominant eigenvalue & eigenvector of the full N x N
        symmetric similarity matrix S = F_norm @ F_norm.T without materializing S.
        """
        n = self.n_movies
        op = _SymmetricSimilarityOperator(self.feature_matrix_norm)
        evals, evecs = eigsh(op, k=1, which="LA")
        lambda1 = float(evals[0])
        v1 = evecs[:, 0].astype(np.float64)

        # Perron-Frobenius orientation: ensure non-negative sum
        if v1.sum() < 0:
            v1 = -v1
        v1 = np.maximum(v1, 0.0)
        norm_l2 = np.linalg.norm(v1)
        if norm_l2 > 0:
            v1 = v1 / norm_l2

        v1_sum = v1.sum()
        v1_l1 = v1 / v1_sum if v1_sum > 0 else np.full(n, 1.0 / n)

        v_min, v_max = float(v1.min()), float(v1.max())
        if v_max - v_min > 1e-12:
            eigen_score = (v1 - v_min) / (v_max - v_min)
        else:
            eigen_score = np.zeros(n, dtype=np.float64)

        self.global_lambda1 = lambda1
        self.global_v1_raw = v1
        self.global_v1_l1 = v1_l1
        self.global_eigen_score = eigen_score

    def select_subset_indices(self, movie_ids=None, preset="top_popular", genre=None, limit=10):
        """Resolve a manageable subset of movie indices (4 <= k <= 16) for matrix inspection."""
        limit = max(4, min(int(limit or 10), 16))

        if movie_ids:
            indices = [self.id_to_idx[int(mid)] for mid in movie_ids if int(mid) in self.id_to_idx]
            # Preserve order and deduplicate
            seen = set()
            unique_indices = []
            for idx in indices:
                if idx not in seen:
                    seen.add(idx)
                    unique_indices.append(idx)
            if len(unique_indices) >= 2:
                return unique_indices[:16]

        sub = self.df.copy()
        if genre and genre != "All":
            sub = sub[sub["genres_list"].apply(lambda gl: genre in gl)]

        if preset == "top_rated":
            sub = sub[sub["vote_count"] >= 200].sort_values(
                ["weighted_rating", "vote_count"], ascending=False
            )
        elif preset == "top_eigen":
            sub = sub.assign(_es=self.global_eigen_score[sub.index]).sort_values(
                "_es", ascending=False
            )
        elif preset == "diverse_classics":
            # Pick top popular movies across distinct primary genres
            sorted_df = sub[sub["vote_count"] >= 500].sort_values("popularity", ascending=False)
            picked = []
            used_genres = set()
            for idx, row in sorted_df.iterrows():
                pg = row["primary_genre"]
                if pg not in used_genres:
                    picked.append(idx)
                    used_genres.add(pg)
                if len(picked) >= limit:
                    break
            if len(picked) < limit:
                for idx in sorted_df.index:
                    if idx not in picked:
                        picked.append(idx)
                    if len(picked) >= limit:
                        break
            return picked[:limit]
        else:
            # Default: top_popular
            sub = sub.sort_values("popularity", ascending=False)

        return [int(i) for i in sub.head(limit).index.tolist()]

    def get_subset_matrix_analysis(self, movie_ids=None, preset="top_popular", genre=None, limit=10):
        """Return Feature Matrix and Cosine Similarity Matrix for a selected subset."""
        indices = self.select_subset_indices(movie_ids=movie_ids, preset=preset, genre=genre, limit=limit)
        k = len(indices)

        F_sub = self.feature_matrix[indices]
        F_sub_norm = self.feature_matrix_norm[indices]

        # Select active non-zero columns (plus always include the 5 numeric columns)
        num_start = len(self.feature_names) - 5
        active_cols = [
            c_idx
            for c_idx in range(self.feature_matrix.shape[1])
            if c_idx >= num_start or np.any(F_sub[:, c_idx] > 1e-6)
        ]
        # Keep display manageable (up to 28 columns: active genres + top active keywords + 5 numeric)
        if len(active_cols) > 28:
            non_num = [c for c in active_cols if c < num_start]
            col_energies = [(c, float(F_sub[:, c].sum())) for c in non_num]
            col_energies.sort(key=lambda x: x[1], reverse=True)
            top_non_num = [c for c, _ in col_energies[:23]]
            active_cols = sorted(top_non_num) + list(range(num_start, len(self.feature_names)))

        S = F_sub_norm @ F_sub_norm.T
        S = np.clip(S, 0.0, 1.0)
        # Ensure exact symmetry numerically
        S = 0.5 * (S + S.T)

        movies_meta = []
        for idx in indices:
            row = self.df.iloc[idx]
            movies_meta.append({
                "id": int(row["id"]),
                "title": row["title"],
                "release_year": int(row["release_year"]),
                "genres": row["genres_list"],
                "vote_average": round(float(row["vote_average"]), 2),
                "popularity": round(float(row["popularity"]), 2),
                "global_eigen_score": round(float(self.global_eigen_score[idx]), 4),
            })

        # Pairwise top similarities (excluding self)
        pairs = []
        for i in range(k):
            for j in range(i + 1, k):
                pairs.append({
                    "movie_a": movies_meta[i]["title"],
                    "movie_b": movies_meta[j]["title"],
                    "movie_a_id": movies_meta[i]["id"],
                    "movie_b_id": movies_meta[j]["id"],
                    "similarity": round(float(S[i, j]), 4),
                    "similarity_pct": round(float(S[i, j]) * 100, 1),
                })
        pairs.sort(key=lambda x: x["similarity"], reverse=True)

        return {
            "count": k,
            "movies": movies_meta,
            "feature_columns": [self.feature_names[c] for c in active_cols],
            "total_feature_dimensions": int(self.feature_matrix.shape[1]),
            "feature_matrix": np.round(F_sub[:, active_cols], 4).tolist(),
            "normalized_feature_matrix": np.round(F_sub_norm[:, active_cols], 4).tolist(),
            "similarity_matrix": np.round(S, 4).tolist(),
            "top_pairs": pairs[:10],
            "mean_off_diagonal_similarity": round(
                float((S.sum() - np.diag(S).sum()) / max(k * (k - 1), 1)), 4
            ),
        }

    def analyze_subset_eigen(
        self, movie_ids=None, preset="top_popular", genre=None, limit=8, matrix_mode="similarity"
    ):
        """
        Perform full symmetric Eigenvalue & Eigenvector Analysis (scipy.linalg.eigh)
        on the symmetric movie relationship matrix R for a selected subset.
        """
        indices = self.select_subset_indices(movie_ids=movie_ids, preset=preset, genre=genre, limit=limit)
        k = len(indices)
        F_sub_norm = self.feature_matrix_norm[indices]

        # Cosine Similarity Matrix S
        S = np.clip(F_sub_norm @ F_sub_norm.T, 0.0, 1.0)
        S = 0.5 * (S + S.T)

        # Construct symmetric Relationship Matrix R
        if matrix_mode == "adjacency":
            # Zero-diagonal weighted affinity matrix: R = S - I
            R = S.copy()
            np.fill_diagonal(R, 0.0)
            mode_label = "Zero-Diagonal Weighted Affinity Matrix (R = S - I)"
        else:
            # Full symmetric cosine similarity matrix: R = S
            R = S.copy()
            mode_label = "Symmetric Cosine Similarity Matrix (R = S)"

        R = 0.5 * (R + R.T)

        # Exact symmetric eigendecomposition using scipy.linalg.eigh (ascending order -> reverse)
        evals_asc, evecs_asc = eigh(R)
        evals = evals_asc[::-1]
        evecs = evecs_asc[:, ::-1]

        # Dominant eigenpair
        lambda1 = float(evals[0])
        v1 = evecs[:, 0].copy()
        if v1.sum() < 0:
            v1 = -v1

        # Normalize dominant eigenvector
        v1_pos = np.maximum(v1, 0.0)
        l1_sum = float(v1_pos.sum())
        v1_l1 = v1_pos / l1_sum if l1_sum > 0 else np.full(k, 1.0 / k)

        v_min, v_max = float(v1.min()), float(v1.max())
        v1_minmax = (v1 - v_min) / (v_max - v_min) if (v_max - v_min) > 1e-12 else np.ones(k)

        # Power Iteration demonstration (12 steps)
        v_iter = np.ones(k, dtype=np.float64) / np.sqrt(k)
        power_history = []
        for step in range(1, 13):
            w = R @ v_iter
            w_norm = float(np.linalg.norm(w))
            if w_norm > 1e-12:
                v_next = w / w_norm
            else:
                v_next = v_iter
            rayleigh = float((v_next.T @ (R @ v_next)) / (v_next.T @ v_next + 1e-12))
            # Align sign for comparison with v1
            if np.dot(v_next, v1) < 0:
                v_cmp = -v_next
            else:
                v_cmp = v_next
            vec_err = float(np.linalg.norm(v_cmp - v1))
            power_history.append({
                "iteration": step,
                "rayleigh_lambda": round(rayleigh, 6),
                "lambda_error": round(abs(rayleigh - lambda1), 6),
                "vector_error": round(vec_err, 6),
            })
            v_iter = v_next

        movies_scores = []
        for i, idx in enumerate(indices):
            row = self.df.iloc[idx]
            movies_scores.append({
                "id": int(row["id"]),
                "title": row["title"],
                "release_year": int(row["release_year"]),
                "genres": row["genres_list"],
                "vote_average": round(float(row["vote_average"]), 2),
                "popularity": round(float(row["popularity"]), 2),
                "raw_v1": round(float(v1[i]), 6),
                "normalized_l1": round(float(v1_l1[i]), 6),
                "normalized_pct": round(float(v1_l1[i]) * 100, 2),
                "minmax_score": round(float(v1_minmax[i]), 4),
            })

        ranked_by_eigen = sorted(movies_scores, key=lambda x: x["raw_v1"], reverse=True)
        for rank_idx, item in enumerate(ranked_by_eigen, start=1):
            item["eigen_rank"] = rank_idx

        return {
            "count": k,
            "matrix_mode": matrix_mode,
            "matrix_mode_label": mode_label,
            "movies": movies_scores,
            "ranked_scores": ranked_by_eigen,
            "similarity_matrix": np.round(S, 4).tolist(),
            "relationship_matrix": np.round(R, 4).tolist(),
            "eigenvalues": [
                {
                    "index": i + 1,
                    "label": f"λ{i + 1}",
                    "value": round(float(val), 6),
                    "is_dominant": i == 0,
                }
                for i, val in enumerate(evals)
            ],
            "eigenvectors": np.round(evecs, 4).tolist(),
            "dominant_eigenvalue": round(lambda1, 6),
            "dominant_eigenvector": [round(float(x), 6) for x in v1],
            "power_iteration": power_history,
            "global_context": {
                "total_movies": self.n_movies,
                "global_dominant_eigenvalue": round(self.global_lambda1, 4),
            },
        }

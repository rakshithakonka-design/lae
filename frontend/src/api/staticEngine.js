/**
 * Client-side static engine backed by Python-exported cinematrix_bundle.json.
 * Activated automatically when running on GitHub Pages (no Flask server).
 */

let bundlePromise = null;

async function getBundle() {
  if (!bundlePromise) {
    const base = import.meta.env.BASE_URL || './';
    const url = `${base.endsWith('/') ? base : `${base}/`}data/cinematrix_bundle.json`;
    bundlePromise = fetch(url).then((res) => {
      if (!res.ok) throw new Error('Failed to load CineMatrix static dataset bundle.');
      return res.json();
    });
  }
  return bundlePromise;
}

function round(val, digits = 4) {
  const f = 10 ** digits;
  return Math.round((val + Number.EPSILON) * f) / f;
}

function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function matVec(A, v) {
  return A.map((row) => dot(row, v));
}

function norm2(v) {
  return Math.sqrt(dot(v, v));
}

/**
 * Exact symmetric eigendecomposition using Cyclic Jacobi Rotations.
 * Returns eigenvalues sorted descending and corresponding eigenvector columns.
 */
function symmetricEigh(matrix) {
  const n = matrix.length;
  const A = matrix.map((r) => [...r]);
  const V = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => (i === j ? 1.0 : 0.0))
  );

  for (let iter = 0; iter < 80 * n * n; iter++) {
    let maxVal = 0;
    let p = 0;
    let q = 1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const av = Math.abs(A[i][j]);
        if (av > maxVal) {
          maxVal = av;
          p = i;
          q = j;
        }
      }
    }
    if (maxVal < 1e-11) break;

    const app = A[p][p];
    const aqq = A[q][q];
    const apq = A[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t =
      tau >= 0
        ? 1 / (tau + Math.sqrt(1 + tau * tau))
        : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    A[p][p] = app - t * apq;
    A[q][q] = aqq + t * apq;
    A[p][q] = 0;
    A[q][p] = 0;

    for (let r = 0; r < n; r++) {
      if (r !== p && r !== q) {
        const arp = A[r][p];
        const arq = A[r][q];
        A[r][p] = c * arp - s * arq;
        A[p][r] = A[r][p];
        A[r][q] = s * arp + c * arq;
        A[q][r] = A[r][q];
      }
    }

    for (let r = 0; r < n; r++) {
      const vrp = V[r][p];
      const vrq = V[r][q];
      V[r][p] = c * vrp - s * vrq;
      V[r][q] = s * vrp + c * vrq;
    }
  }

  const pairs = Array.from({ length: n }, (_, i) => ({
    val: A[i][i],
    vec: V.map((row) => row[i]),
  })).sort((a, b) => b.val - a.val);

  return {
    eigenvalues: pairs.map((p) => p.val),
    eigenvectors: Array.from({ length: n }, (_, row) =>
      pairs.map((p) => p.vec[row])
    ),
  };
}

function selectSubsetIndices(bundle, { movie_ids, preset = 'top_popular', genre = 'All', limit = 10 }) {
  const k = Math.max(4, Math.min(Number(limit || 10), 16));
  const movies = bundle.movies;
  const idToIdx = new Map(movies.map((m, idx) => [m.id, idx]));

  if (Array.isArray(movie_ids) && movie_ids.length >= 2) {
    const seen = new Set();
    const picked = [];
    for (const rawId of movie_ids) {
      const id = Number(rawId);
      if (idToIdx.has(id) && !seen.has(id)) {
        seen.add(id);
        picked.push(idToIdx.get(id));
      }
    }
    if (picked.length >= 2) return picked.slice(0, 16);
  }

  let indexed = movies.map((m, idx) => ({ m, idx }));
  if (genre && genre !== 'All') {
    indexed = indexed.filter(({ m }) => m.genres.includes(genre));
  }

  if (preset === 'top_rated') {
    indexed.sort((a, b) => b.m.weighted_rating - a.m.weighted_rating || b.m.vote_count - a.m.vote_count);
  } else if (preset === 'top_eigen') {
    indexed.sort((a, b) => b.m.eigen_score - a.m.eigen_score);
  } else if (preset === 'diverse_classics') {
    const sorted = indexed
      .filter(({ m }) => m.vote_count >= 500)
      .sort((a, b) => b.m.popularity - a.m.popularity);
    const picked = [];
    const usedGenres = new Set();
    for (const item of sorted) {
      if (!usedGenres.has(item.m.primary_genre)) {
        picked.push(item.idx);
        usedGenres.add(item.m.primary_genre);
      }
      if (picked.length >= k) break;
    }
    if (picked.length < k) {
      for (const item of sorted) {
        if (!picked.includes(item.idx)) picked.push(item.idx);
        if (picked.length >= k) break;
      }
    }
    return picked.slice(0, k);
  } else {
    indexed.sort((a, b) => b.m.popularity - a.m.popularity);
  }

  return indexed.slice(0, k).map((x) => x.idx);
}

export async function staticDashboard() {
  const b = await getBundle();
  return b.dashboard;
}

export async function staticDatasetInfo() {
  const b = await getBundle();
  return b.dataset_info;
}

export async function staticMovies(params = {}) {
  const b = await getBundle();
  const {
    search = '',
    genre = 'All',
    min_rating = 0,
    min_year = 0,
    max_year = 9999,
    sort_by = 'popularity',
    order = 'desc',
    page = 1,
    per_page = 24,
  } = params;

  let list = [...b.movies];
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    list = list.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        (m.director || '').toLowerCase().includes(q)
    );
  }
  if (genre && genre !== 'All') {
    list = list.filter((m) => m.genres.includes(genre));
  }
  if (Number(min_rating) > 0) {
    list = list.filter((m) => m.vote_average >= Number(min_rating));
  }
  if (Number(min_year) > 0) {
    list = list.filter((m) => m.release_year >= Number(min_year));
  }
  if (Number(max_year) < 9999) {
    list = list.filter((m) => m.release_year > 0 && m.release_year <= Number(max_year));
  }

  const allowedSorts = new Set([
    'popularity',
    'vote_average',
    'weighted_rating',
    'eigen_score',
    'release_year',
    'vote_count',
    'title',
  ]);
  const sortField = allowedSorts.has(sort_by) ? sort_by : 'popularity';
  const asc = String(order).toLowerCase() === 'asc';

  list.sort((a, bItem) => {
    const va = a[sortField];
    const vb = bItem[sortField];
    if (typeof va === 'string') {
      return asc ? va.localeCompare(vb) : vb.localeCompare(va);
    }
    return asc ? va - vb : vb - va;
  });

  const p = Math.max(1, Number(page) || 1);
  const pp = Math.max(1, Math.min(Number(per_page) || 24, 100));
  const total = list.length;
  const start = (p - 1) * pp;
  return {
    total,
    page: p,
    per_page: pp,
    total_pages: Math.max(1, Math.ceil(total / pp)),
    items: list.slice(start, start + pp),
  };
}

export async function staticMovieOptions(q = '', limit = 40) {
  const b = await getBundle();
  const query = q.trim().toLowerCase();
  let list = b.movies;
  if (query) {
    list = list.filter((m) => m.title.toLowerCase().includes(query));
  }
  const lim = Math.max(10, Math.min(Number(limit) || 40, 200));
  return {
    options: [...list]
      .sort((a, bItem) => bItem.popularity - a.popularity)
      .slice(0, lim)
      .map((m) => ({
        id: m.id,
        title: m.title,
        release_year: m.release_year,
        genres: m.genres,
        poster_url: m.poster_url,
        vote_average: m.vote_average,
        popularity: m.popularity,
      })),
  };
}

export async function staticMovieDetail(id) {
  const b = await getBundle();
  const found = b.movies.find((m) => m.id === Number(id));
  if (!found) throw new Error(`Movie with ID ${id} not found`);
  return found;
}

export async function staticMatrixAnalysis(payload = {}) {
  const b = await getBundle();
  const indices = selectSubsetIndices(b, payload);
  const k = indices.length;
  const totalCols = b.feature_names.length;
  const numStart = totalCols - 5;

  const F_sub = indices.map((i) => b.feature_matrix[i]);
  const F_sub_norm = indices.map((i) => b.feature_matrix_norm[i]);

  let activeCols = [];
  for (let c = 0; c < totalCols; c++) {
    if (c >= numStart || F_sub.some((row) => row[c] > 1e-6)) {
      activeCols.push(c);
    }
  }
  if (activeCols.length > 28) {
    const nonNum = activeCols.filter((c) => c < numStart);
    nonNum.sort(
      (c1, c2) =>
        F_sub.reduce((acc, r) => acc + r[c2], 0) -
        F_sub.reduce((acc, r) => acc + r[c1], 0)
    );
    const topNonNum = nonNum.slice(0, 23).sort((a, bCol) => a - bCol);
    activeCols = [...topNonNum, ...Array.from({ length: 5 }, (_, i) => numStart + i)];
  }

  const S = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (__, j) => {
      const val = Math.max(0, Math.min(1, dot(F_sub_norm[i], F_sub_norm[j])));
      return round(val, 4);
    })
  );

  const moviesMeta = indices.map((idx) => {
    const m = b.movies[idx];
    return {
      id: m.id,
      title: m.title,
      release_year: m.release_year,
      genres: m.genres,
      vote_average: m.vote_average,
      popularity: m.popularity,
      global_eigen_score: m.eigen_score,
    };
  });

  const pairs = [];
  let offDiagSum = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      if (i !== j) offDiagSum += S[i][j];
      if (j > i) {
        pairs.push({
          movie_a: moviesMeta[i].title,
          movie_b: moviesMeta[j].title,
          movie_a_id: moviesMeta[i].id,
          movie_b_id: moviesMeta[j].id,
          similarity: S[i][j],
          similarity_pct: round(S[i][j] * 100, 1),
        });
      }
    }
  }
  pairs.sort((a, bItem) => bItem.similarity - a.similarity);

  return {
    count: k,
    movies: moviesMeta,
    feature_columns: activeCols.map((c) => b.feature_names[c]),
    total_feature_dimensions: totalCols,
    feature_matrix: F_sub.map((r) => activeCols.map((c) => round(r[c], 4))),
    normalized_feature_matrix: F_sub_norm.map((r) => activeCols.map((c) => round(r[c], 4))),
    similarity_matrix: S,
    top_pairs: pairs.slice(0, 10),
    mean_off_diagonal_similarity: round(offDiagSum / Math.max(k * (k - 1), 1), 4),
  };
}

export async function staticEigenAnalysis(payload = {}) {
  const b = await getBundle();
  const indices = selectSubsetIndices(b, payload);
  const k = indices.length;
  const matrixMode = payload.matrix_mode || 'similarity';
  const F_sub_norm = indices.map((i) => b.feature_matrix_norm[i]);

  const S = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (__, j) =>
      Math.max(0, Math.min(1, dot(F_sub_norm[i], F_sub_norm[j])))
    )
  );

  const R = S.map((row, i) =>
    row.map((val, j) => (matrixMode === 'adjacency' && i === j ? 0 : val))
  );

  const modeLabel =
    matrixMode === 'adjacency'
      ? 'Zero-Diagonal Weighted Affinity Matrix (R = S - I)'
      : 'Symmetric Cosine Similarity Matrix (R = S)';

  const { eigenvalues, eigenvectors } = symmetricEigh(R);
  const lambda1 = eigenvalues[0];
  let v1 = eigenvectors.map((row) => row[0]);
  if (v1.reduce((a, x) => a + x, 0) < 0) {
    v1 = v1.map((x) => -x);
  }

  const v1Pos = v1.map((x) => Math.max(0, x));
  const l1Sum = v1Pos.reduce((a, x) => a + x, 0);
  const v1L1 = l1Sum > 0 ? v1Pos.map((x) => x / l1Sum) : Array(k).fill(1 / k);
  const vMin = Math.min(...v1);
  const vMax = Math.max(...v1);
  const v1MinMax =
    vMax - vMin > 1e-12 ? v1.map((x) => (x - vMin) / (vMax - vMin)) : Array(k).fill(1);

  // Power iteration (12 steps)
  let vIter = Array(k).fill(1 / Math.sqrt(k));
  const powerHistory = [];
  for (let step = 1; step <= 12; step++) {
    const w = matVec(R, vIter);
    const wn = norm2(w);
    const vNext = wn > 1e-12 ? w.map((x) => x / wn) : vIter;
    const Rv = matVec(R, vNext);
    const rayleigh = dot(vNext, Rv) / (dot(vNext, vNext) + 1e-12);
    const sign = dot(vNext, v1) < 0 ? -1 : 1;
    const diff = vNext.map((x, idx) => sign * x - v1[idx]);
    powerHistory.push({
      iteration: step,
      rayleigh_lambda: round(rayleigh, 6),
      lambda_error: round(Math.abs(rayleigh - lambda1), 6),
      vector_error: round(norm2(diff), 6),
    });
    vIter = vNext;
  }

  const moviesScores = indices.map((idx, i) => {
    const m = b.movies[idx];
    return {
      id: m.id,
      title: m.title,
      release_year: m.release_year,
      genres: m.genres,
      vote_average: m.vote_average,
      popularity: m.popularity,
      raw_v1: round(v1[i], 6),
      normalized_l1: round(v1L1[i], 6),
      normalized_pct: round(v1L1[i] * 100, 2),
      minmax_score: round(v1MinMax[i], 4),
    };
  });

  const rankedByEigen = [...moviesScores]
    .sort((a, bItem) => bItem.raw_v1 - a.raw_v1)
    .map((item, idx) => ({ ...item, eigen_rank: idx + 1 }));

  return {
    count: k,
    matrix_mode: matrixMode,
    matrix_mode_label: modeLabel,
    movies: moviesScores,
    ranked_scores: rankedByEigen,
    similarity_matrix: S.map((r) => r.map((v) => round(v, 4))),
    relationship_matrix: R.map((r) => r.map((v) => round(v, 4))),
    eigenvalues: eigenvalues.map((val, i) => ({
      index: i + 1,
      label: `λ${i + 1}`,
      value: round(val, 6),
      is_dominant: i === 0,
    })),
    eigenvectors: eigenvectors.map((r) => r.map((v) => round(v, 4))),
    dominant_eigenvalue: round(lambda1, 6),
    dominant_eigenvector: v1.map((x) => round(x, 6)),
    power_iteration: powerHistory,
    global_context: {
      total_movies: b.movies.length,
      global_dominant_eigenvalue: b.global_dominant_eigenvalue,
    },
  };
}

export async function staticRankings(payload = {}) {
  const b = await getBundle();
  let we = Math.max(0, Number(payload.w_eigen ?? 0.3));
  let wr = Math.max(0, Number(payload.w_rating ?? 0.4));
  let wp = Math.max(0, Number(payload.w_popularity ?? 0.3));
  let wSum = we + wr + wp;
  if (wSum <= 1e-9) {
    we = 0.3;
    wr = 0.4;
    wp = 0.3;
    wSum = 1.0;
  }
  const nwe = we / wSum;
  const nwr = wr / wSum;
  const nwp = wp / wSum;

  const scored = b.movies
    .map((m) => {
      const eigenC = nwe * m.eigen_score;
      const ratingC = nwr * m.rating_norm;
      const popC = nwp * m.popularity_norm;
      return {
        ...m,
        final_score: round(eigenC + ratingC + popC, 4),
        eigen_contribution: round(eigenC, 4),
        rating_contribution: round(ratingC, 4),
        popularity_contribution: round(popC, 4),
      };
    })
    .sort((a, bItem) => bItem.final_score - a.final_score)
    .map((m, idx) => ({ ...m, rank: idx + 1 }));

  let filtered = scored;
  const { genre = 'All', min_rating = 0, min_year = 0, max_year = 9999, search = '', page = 1, per_page = 25 } = payload;

  if (genre && genre !== 'All') {
    filtered = filtered.filter((m) => m.genres.includes(genre));
  }
  if (Number(min_rating) > 0) {
    filtered = filtered.filter((m) => m.vote_average >= Number(min_rating));
  }
  if (Number(min_year) > 0) {
    filtered = filtered.filter((m) => m.release_year >= Number(min_year));
  }
  if (Number(max_year) < 9999) {
    filtered = filtered.filter((m) => m.release_year > 0 && m.release_year <= Number(max_year));
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter((m) => m.title.toLowerCase().includes(q));
  }

  const total = filtered.length;
  const p = Math.max(1, Number(page) || 1);
  const pp = Math.max(5, Math.min(Number(per_page) || 25, 100));
  const start = (p - 1) * pp;
  const items = filtered.slice(start, start + pp).map((m, idx) => ({
    ...m,
    filtered_rank: start + idx + 1,
  }));
  const top10 = filtered.slice(0, 10).map((m, idx) => ({
    ...m,
    filtered_rank: idx + 1,
  }));

  return {
    weights: {
      raw: { eigen: we, rating: wr, popularity: wp },
      normalized: { eigen: round(nwe, 4), rating: round(nwr, 4), popularity: round(nwp, 4) },
    },
    total,
    page: p,
    per_page: pp,
    total_pages: Math.max(1, Math.ceil(total / pp)),
    items,
    top_10_chart: top10,
  };
}

export async function staticRecommendations(movieId, topN = 5) {
  const b = await getBundle();
  const qIdx = b.movies.findIndex((m) => m.id === Number(movieId));
  if (qIdx === -1) throw new Error(`Movie with ID ${movieId} not found`);

  const qMovie = b.movies[qIdx];
  const simRow = b.rec_similarity_matrix[qIdx];
  const n = Math.max(1, Math.min(Number(topN) || 5, 20));

  const ranked = simRow
    .map((sim, idx) => ({ sim, idx }))
    .filter((x) => x.idx !== qIdx)
    .sort((a, bItem) => bItem.sim - a.sim)
    .slice(0, n);

  const qGenres = new Set(qMovie.genres);
  const qKeywords = new Set((qMovie.keywords || []).map((k) => k.toLowerCase()));
  const qCast = new Set(qMovie.cast || []);
  const qDir = (qMovie.director || '').trim();

  const recommendations = ranked.map(({ sim, idx }, rankIdx) => {
    const rec = b.movies[idx];
    const sharedGenres = rec.genres.filter((g) => qGenres.has(g)).sort();
    const sharedKeywords = (rec.keywords || [])
      .map((k) => k.toLowerCase())
      .filter((k) => qKeywords.has(k))
      .sort()
      .slice(0, 6);
    const sharedCast = (rec.cast || []).filter((c) => qCast.has(c)).sort().slice(0, 4);
    const recDir = (rec.director || '').trim();
    const sameDirector = Boolean(qDir && recDir && qDir === recDir);

    const reasons = [];
    if (sharedGenres.length) reasons.push(`Shares genre(s): ${sharedGenres.join(', ')}`);
    if (sameDirector) reasons.push(`Same director: ${qDir}`);
    if (sharedCast.length) reasons.push(`Shared cast: ${sharedCast.join(', ')}`);
    if (sharedKeywords.length) reasons.push(`Matching themes/keywords: ${sharedKeywords.join(', ')}`);
    if (!reasons.length) reasons.push('Similar narrative tone and plot vocabulary in movie overview.');

    return {
      rank: rankIdx + 1,
      id: rec.id,
      title: rec.title,
      release_year: rec.release_year,
      release_date: rec.release_date,
      genres: rec.genres,
      keywords: (rec.keywords || []).slice(0, 8),
      director: recDir,
      cast: (rec.cast || []).slice(0, 5),
      overview: rec.overview,
      tagline: rec.tagline,
      poster_url: rec.poster_url,
      vote_average: rec.vote_average,
      vote_count: rec.vote_count,
      popularity: rec.popularity,
      eigen_score: rec.eigen_score,
      similarity_score: round(sim, 4),
      similarity_pct: round(sim * 100, 1),
      explanation: {
        shared_genres: sharedGenres,
        shared_keywords: sharedKeywords,
        shared_cast: sharedCast,
        same_director: sameDirector,
        summary: reasons.join(' • '),
      },
    };
  });

  return {
    source_movie: qMovie,
    recommendations,
  };
}

export async function staticComparison(movieIds = []) {
  const b = await getBundle();
  const idToIdx = new Map(b.movies.map((m, idx) => [m.id, idx]));
  const uniqueIds = [];
  const seen = new Set();
  for (const rawId of movieIds) {
    const id = Number(rawId);
    if (idToIdx.has(id) && !seen.has(id)) {
      seen.add(id);
      uniqueIds.push(id);
    }
  }
  if (uniqueIds.length < 2) {
    throw new Error('At least 2 valid movie IDs are required for comparison.');
  }

  const pickedIds = uniqueIds.slice(0, 6);
  const indices = pickedIds.map((id) => idToIdx.get(id));

  const maxRuntime = Math.max(...b.movies.map((m) => m.runtime), 1);
  const maxBudget = Math.max(...b.movies.map((m) => m.budget), 1);
  const maxRevenue = Math.max(...b.movies.map((m) => m.revenue), 1);

  const movies = indices.map((idx) => {
    const m = b.movies[idx];
    return {
      ...m,
      default_score: round(0.3 * m.eigen_score + 0.4 * m.rating_norm + 0.3 * m.popularity_norm, 4),
      radar: {
        Rating: round(m.vote_average * 10, 1),
        Popularity: round(m.popularity_norm * 100, 1),
        Eigenvector: round(m.eigen_score * 100, 1),
        Runtime: round(Math.min(100, (m.runtime / maxRuntime) * 100), 1),
        'Box Office': round(
          Math.min(100, (Math.log1p(m.revenue) / Math.log1p(maxRevenue)) * 100),
          1
        ),
        Budget: round(
          Math.min(100, (Math.log1p(m.budget) / Math.log1p(maxBudget)) * 100),
          1
        ),
      },
    };
  });

  const simMatrix = indices.map((i) =>
    indices.map((j) =>
      round(Math.max(0, Math.min(1, dot(b.feature_matrix_norm[i], b.feature_matrix_norm[j]))), 4)
    )
  );

  return { movies, similarity_matrix: simMatrix };
}

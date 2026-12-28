import axios from 'axios';

const apiBase = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
  : '/api';

const api = axios.create({
  baseURL: apiBase,
  timeout: 20000,
});

export const fetchDashboard = () => api.get('/dashboard').then((r) => r.data);

export const fetchDatasetInfo = () => api.get('/dataset/info').then((r) => r.data);

export const fetchMovies = (params) => api.get('/movies', { params }).then((r) => r.data);

export const fetchMovieOptions = (q = '', limit = 40) =>
  api.get('/movies/options', { params: { q, limit } }).then((r) => r.data);

export const fetchMovieDetail = (id) => api.get(`/movies/${id}`).then((r) => r.data);

export const fetchMatrixAnalysis = (payload) =>
  api.post('/matrix/analysis', payload).then((r) => r.data);

export const fetchEigenAnalysis = (payload) =>
  api.post('/eigen/analysis', payload).then((r) => r.data);

export const fetchRankings = (payload) =>
  api.post('/rankings', payload).then((r) => r.data);

export const fetchRecommendations = (movieId, topN = 5) =>
  api.get(`/recommendations/${movieId}`, { params: { top_n: topN } }).then((r) => r.data);

export const fetchComparison = (movieIds) =>
  api.post('/compare', { movie_ids: movieIds }).then((r) => r.data);

export default api;

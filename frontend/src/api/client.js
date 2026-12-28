import axios from 'axios';
import {
  staticDashboard,
  staticDatasetInfo,
  staticMovies,
  staticMovieOptions,
  staticMovieDetail,
  staticMatrixAnalysis,
  staticEigenAnalysis,
  staticRankings,
  staticRecommendations,
  staticComparison,
} from './staticEngine';

const useStaticMode =
  import.meta.env.VITE_STATIC_MODE === 'true' ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io'));

const apiBase = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
  : '/api';

const api = axios.create({
  baseURL: apiBase,
  timeout: 20000,
});

export const fetchDashboard = () =>
  useStaticMode ? staticDashboard() : api.get('/dashboard').then((r) => r.data);

export const fetchDatasetInfo = () =>
  useStaticMode ? staticDatasetInfo() : api.get('/dataset/info').then((r) => r.data);

export const fetchMovies = (params) =>
  useStaticMode ? staticMovies(params) : api.get('/movies', { params }).then((r) => r.data);

export const fetchMovieOptions = (q = '', limit = 40) =>
  useStaticMode
    ? staticMovieOptions(q, limit)
    : api.get('/movies/options', { params: { q, limit } }).then((r) => r.data);

export const fetchMovieDetail = (id) =>
  useStaticMode ? staticMovieDetail(id) : api.get(`/movies/${id}`).then((r) => r.data);

export const fetchMatrixAnalysis = (payload) =>
  useStaticMode
    ? staticMatrixAnalysis(payload)
    : api.post('/matrix/analysis', payload).then((r) => r.data);

export const fetchEigenAnalysis = (payload) =>
  useStaticMode
    ? staticEigenAnalysis(payload)
    : api.post('/eigen/analysis', payload).then((r) => r.data);

export const fetchRankings = (payload) =>
  useStaticMode ? staticRankings(payload) : api.post('/rankings', payload).then((r) => r.data);

export const fetchRecommendations = (movieId, topN = 5) =>
  useStaticMode
    ? staticRecommendations(movieId, topN)
    : api.get(`/recommendations/${movieId}`, { params: { top_n: topN } }).then((r) => r.data);

export const fetchComparison = (movieIds) =>
  useStaticMode
    ? staticComparison(movieIds)
    : api.post('/compare', { movie_ids: movieIds }).then((r) => r.data);

export default api;

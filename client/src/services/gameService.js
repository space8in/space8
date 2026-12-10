import api from './api';

export const getGames = async (params = {}) => {
  const res = await api.get('/games', { params });
  return res.data;
};

export const getGameBySlug = async (slug) => {
  const res = await api.get(`/games/slug/${slug}`);
  return res.data;
};


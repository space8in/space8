import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to attach JWT token & preserve FormData boundary
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('bl_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle common errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // If token expired, clear local storage
    if (error.response && error.response.status === 401) {
      if (localStorage.getItem('bl_token')) {
        localStorage.removeItem('bl_token');
        localStorage.removeItem('bl_user');
      }
    }
    return Promise.reject(error);
  }
);

export default api;

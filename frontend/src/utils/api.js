import axios from 'axios';

// LOCAL: http://localhost:8000
// DEPLOYED: set REACT_APP_API_URL=https://your-app.onrender.com in Vercel env vars
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('cxip_token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('cxip_token');
      localStorage.removeItem('cxip_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;

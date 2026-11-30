import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('agriconnect_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join(', ');
  }
  return error?.message || fallback;
}

export const AuthAPI = {
  registerFarmer: (data) => api.post('/api/auth/register/farmer', data).then((r) => r.data),
  registerBuyer: (data) => api.post('/api/auth/register/buyer', data).then((r) => r.data),
  login: (data) => api.post('/api/auth/login', data).then((r) => r.data),
  me: () => api.get('/api/auth/me').then((r) => r.data),
  updateFarmerProfile: (data) => api.put('/api/auth/profile/farmer', data).then((r) => r.data),
  updateBuyerProfile: (data) => api.put('/api/auth/profile/buyer', data).then((r) => r.data),
};

export const ProductAPI = {
  list: (params) => api.get('/api/products', { params }).then((r) => r.data),
  myListings: () => api.get('/api/products/my-listings').then((r) => r.data),
  detail: (id) => api.get(`/api/products/${id}`).then((r) => r.data),
  create: (data) => api.post('/api/products', data).then((r) => r.data),
  uploadImage: (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post(`/api/products/${id}/image`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data);
  },
  update: (id, data) => api.put(`/api/products/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/api/products/${id}`).then((r) => r.data),
};

export const BidAPI = {
  place: (data) => api.post('/api/bids', data).then((r) => r.data),
  myBids: () => api.get('/api/bids/my-bids').then((r) => r.data),
  received: () => api.get('/api/bids/received').then((r) => r.data),
  byProduct: (productId) => api.get(`/api/bids/product/${productId}`).then((r) => r.data),
  accept: (bidId) => api.post(`/api/bids/${bidId}/accept`).then((r) => r.data),
  reject: (bidId) => api.post(`/api/bids/${bidId}/reject`).then((r) => r.data),
};

export const TransactionAPI = {
  list: () => api.get('/api/transactions').then((r) => r.data),
  payWithWallet: (txId) => api.post(`/api/transactions/${txId}/pay-wallet`).then((r) => r.data),
};

export const WalletAPI = {
  get: () => api.get('/api/wallet').then((r) => r.data),
  addFunds: (data) => api.post('/api/wallet/add-funds', data).then((r) => r.data),
  simulateRefund: (data) => api.post('/api/wallet/simulate-refund', data).then((r) => r.data),
};

export const RewardsAPI = {
  get: () => api.get('/api/rewards').then((r) => r.data),
};

export const EquipmentAPI = {
  list: (params) => api.get('/api/equipment', { params }).then((r) => r.data),
  create: (data) => api.post('/api/equipment', data).then((r) => r.data),
  order: (data) => api.post('/api/equipment/orders', data).then((r) => r.data),
  myOrders: () => api.get('/api/equipment/orders/my').then((r) => r.data),
};

export const MarketAPI = {
  overview: (crop) => api.get('/api/market-intelligence', { params: crop ? { crop } : {} }).then((r) => r.data),
  recommend: (params) => api.get('/api/market-intelligence/recommend', { params }).then((r) => r.data),
};

export const AssistantAPI = {
  chat: (data) => api.post('/api/assistant/chat', data).then((r) => r.data),
  history: (sessionId) => api.get('/api/assistant/history', { params: { session_id: sessionId } }).then((r) => r.data),
  clear: (sessionId) => api.delete('/api/assistant/history', { params: { session_id: sessionId } }).then((r) => r.data),
};

export const NotificationAPI = {
  list: () => api.get('/api/notifications').then((r) => r.data),
  markRead: (id) => api.post(`/api/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.post('/api/notifications/read-all').then((r) => r.data),
};

export const AdminAPI = {
  stats: () => api.get('/api/admin/stats').then((r) => r.data),
  users: (role) => api.get('/api/admin/users', { params: role ? { role } : {} }).then((r) => r.data),
  toggleUser: (id) => api.patch(`/api/admin/users/${id}/toggle-active`).then((r) => r.data),
  bids: () => api.get('/api/admin/bids').then((r) => r.data),
  awardBonus: (data) => api.post('/api/admin/rewards/award', data).then((r) => r.data),
};

export const PublicAPI = {
  stats: () => api.get('/api/public/stats').then((r) => r.data),
  health: () => api.get('/api/health').then((r) => r.data),
};

export default api;

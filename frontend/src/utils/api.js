import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle authorization expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      // Clear token and redirect to login if session expires
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      // Dispatch custom event to let app component react to logout
      window.dispatchEvent(new Event('session-expired'));
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data.token) {
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
    }
    return res.data;
  },
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
  me: async () => {
    const res = await api.get('/auth/me');
    return res.data;
  },
  getCurrentUser: () => {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  }
};

export const leavesAPI = {
  getAll: async () => {
    const res = await api.get('/leaves');
    return res.data;
  },
  apply: async (leaveData) => {
    const res = await api.post('/leaves', leaveData);
    return res.data;
  },
  review: async (id, status, adminNotes) => {
    const res = await api.put(`/leaves/${id}`, { status, adminNotes });
    return res.data;
  }
};

export const balancesAPI = {
  getMine: async () => {
    const res = await api.get('/balances');
    return res.data;
  }
};

export const notificationsAPI = {
  getMine: async () => {
    const res = await api.get('/notifications');
    return res.data;
  },
  markAsRead: async (id) => {
    const res = await api.put(`/notifications/${id}/read`);
    return res.data;
  }
};

export const adminAPI = {
  getEmployees: async () => {
    const res = await api.get('/admin/employees');
    return res.data;
  },
  adjustBalance: async (adjustData) => {
    const res = await api.post('/admin/balances/adjust', adjustData);
    return res.data;
  }
};

export default api;

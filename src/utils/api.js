async function request(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.message || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  getMe: () => request('/api/auth/me'),
  loginDemo: () => request('/api/auth/demo', { method: 'POST' }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  uploadGoogleJson: (jsonText) =>
    request('/api/auth/google/upload-json', { method: 'POST', body: JSON.stringify({ json: jsonText }) }),
  disconnectGoogle: () => request('/api/auth/google/disconnect', { method: 'POST' }),

  getDashboard: ({ period, date, account = 'all' }) =>
    request(`/api/dashboard?period=${encodeURIComponent(period)}&date=${encodeURIComponent(date)}&account=${encodeURIComponent(account)}`),

  getInsights: ({ period, date }) =>
    request(`/api/insights?period=${encodeURIComponent(period)}&date=${encodeURIComponent(date)}`),

  getTransactions: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/transactions?${qs}`);
  },

  createTransaction: (payload) =>
    request('/api/transactions', { method: 'POST', body: JSON.stringify(payload) }),

  updateTransaction: (id, payload) =>
    request(`/api/transactions/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  deleteTransaction: (id) =>
    request(`/api/transactions/${id}`, { method: 'DELETE' }),

  getCategories: () => request('/api/categories'),
  updateCategory: (id, payload) =>
    request(`/api/categories/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getAccounts: () => request('/api/accounts'),
  updateAccount: (id, payload) =>
    request(`/api/accounts/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  testGmail: (payload) =>
    request('/api/sync/test', { method: 'POST', body: JSON.stringify(payload) }),
  syncGmail: () => request('/api/sync/gmail', { method: 'POST' }),
  syncDemo: () => request('/api/sync/demo', { method: 'POST' }),
  clearDemo: () => request('/api/sync/clear-demo', { method: 'DELETE' }),
  parseEmail: (payload) =>
    request('/api/sync/parse-email', { method: 'POST', body: JSON.stringify(payload) }),
  getSyncLogs: () => request('/api/sync/logs'),

  getChatHistory: () => request('/api/agent/chat'),
  sendChat: (message) =>
    request('/api/agent/chat', { method: 'POST', body: JSON.stringify({ message }) }),
  clearChat: () => request('/api/agent/chat', { method: 'DELETE' }),

  getSettings: () => request('/api/settings'),
  updateSettings: (payload) =>
    request('/api/settings', { method: 'PATCH', body: JSON.stringify(payload) }),

  getWebhookConfig: () => request('/api/webhook/config'),
  regenerateWebhookToken: () => request('/api/webhook/regenerate', { method: 'POST' }),
  testWebhook: (payload) => request('/api/webhook/test', { method: 'POST', body: JSON.stringify(payload) }),
};

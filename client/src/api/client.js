const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
export const TOKEN_KEY = 'medime_token';

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be blocked in private modes; the app still works for this tab
    // until a refresh.
  }
}

async function parseError(response) {
  let message = `Request failed (${response.status}). Please try again.`;
  try {
    const data = await response.json();
    if (data?.error) message = data.error;
  } catch {
    // Keep the generic message when the body is not JSON.
  }
  return new ApiError(message, response.status);
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }

  if (response.status === 204) return null;
  if (!response.ok) throw await parseError(response);
  try {
    return await response.json();
  } catch {
    throw new ApiError('The server returned an unexpected response.', response.status);
  }
}

function uploadReport(formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/reports`);
    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(data.error || `Upload failed (${xhr.status}). Please try again.`, xhr.status));
    };
    xhr.onerror = () => reject(new ApiError('Could not reach the server. Check your connection and try again.', 0));
    xhr.send(formData);
  });
}

async function downloadReport(id, filename = 'medime-report') {
  const token = getToken();
  let response;
  try {
    response = await fetch(`${API_BASE}/reports/${id}/file`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }
  if (!response.ok) throw await parseError(response);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'medime-report';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const api = {
  health: () => request('/health', { auth: false }),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => request('/auth/me'),

  getProfile: () => request('/profile'),
  updateProfile: (payload) => request('/profile', { method: 'PUT', body: payload }),

  listReports: () => request('/reports'),
  getReport: (id) => request(`/reports/${id}`),
  updateReport: (id, payload) => request(`/reports/${id}`, { method: 'PATCH', body: payload }),
  deleteReport: (id) => request(`/reports/${id}`, { method: 'DELETE' }),
  uploadReport,
  downloadReport,

  listConsultations: (limit = 20) => request(`/consultations?limit=${encodeURIComponent(limit)}`),
  getConsultation: (id) => request(`/consultations/${id}`),
  createConsultation: (payload) => request('/consultations', { method: 'POST', body: payload }),
  deleteConsultation: (id) => request(`/consultations/${id}`, { method: 'DELETE' }),

  nearby: (params) => {
    const query = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    return request(`/providers/nearby?${query.toString()}`);
  },
};

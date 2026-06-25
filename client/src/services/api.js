const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

function getAccessToken() {
  return localStorage.getItem("omniaudit_access_token");
}

function getRefreshToken() {
  return localStorage.getItem("omniaudit_refresh_token");
}

export function saveSession(result) {
  localStorage.setItem("omniaudit_access_token", result.accessToken);
  localStorage.setItem("omniaudit_refresh_token", result.refreshToken);
  localStorage.setItem("omniaudit_user", JSON.stringify(result.user));
}

export function clearSession() {
  localStorage.removeItem("omniaudit_access_token");
  localStorage.removeItem("omniaudit_refresh_token");
  localStorage.removeItem("omniaudit_user");
}

async function refreshSession() {
  const refreshToken = getRefreshToken();

  if (!refreshToken) {
    throw new Error("Please login again.");
  }

  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    clearSession();
    throw new Error(data.message || "Please login again.");
  }

  saveSession(data);
  return data.accessToken;
}

async function request(path, options = {}) {
  const { skipAuthRetry = false, ...fetchOptions } = options;
  const token = getAccessToken();
  const headers = {
    ...(fetchOptions.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...fetchOptions.headers,
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...fetchOptions,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && !skipAuthRetry && !path.startsWith("/auth/")) {
    await refreshSession();
    return request(path, { ...fetchOptions, skipAuthRetry: true });
  }

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

export function registerUser(payload) {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload) {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
    skipAuthRetry: true,
  });
}

export async function logoutUser() {
  const refreshToken = getRefreshToken();

  if (!refreshToken) {
    clearSession();
    return;
  }

  await request("/auth/logout", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
    skipAuthRetry: true,
  }).catch(() => {});

  clearSession();
}

export function fetchDocuments() {
  return request("/documents");
}

export function uploadDocument(file) {
  const formData = new FormData();
  formData.append("file", file);

  return request("/documents/upload", {
    method: "POST",
    body: formData,
  });
}

export function deleteDocument(documentId) {
  return request(`/documents/${documentId}`, {
    method: "DELETE",
  });
}

export function askQuestion(question) {
  return request("/audit/query", {
    method: "POST",
    body: JSON.stringify({ question }),
  });
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || response.statusText);
  }

  return response.json();
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      fetchApi<{ user: any; token: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    register: (data: { email: string; password: string; name: string }) =>
      fetchApi<{ user: any; token: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    me: () => fetchApi<any>("/api/auth/me"),
    updateProfile: (data: { name?: string; email?: string }) =>
      fetchApi<any>("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    changePassword: (data: { currentPassword: string; newPassword: string }) =>
      fetchApi<any>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify(data),
      }),
  },
  regions: {
    list: () => fetchApi<any[]>("/api/regions"),
    get: (id: string) => fetchApi<any>(`/api/regions/${id}`),
    create: (data: { name: string; coordinates: any; area?: number }) =>
      fetchApi<any>("/api/regions", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: { name?: string; coordinates?: any; area?: number }) =>
      fetchApi<any>(`/api/regions/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchApi<any>(`/api/regions/${id}`, { method: "DELETE" }),
  },
  changes: {
    list: (regionId?: string) =>
      fetchApi<any[]>(`/api/changes${regionId ? `?region_id=${regionId}` : ""}`),
    get: (id: string) => fetchApi<any>(`/api/changes/${id}`),
    detect: (data: { region_id: number; image_a_id: string; image_b_id: string }) =>
      fetchApi<any>("/change/detect", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    history: (regionId: string, limit?: number) =>
      fetchApi<any>(`/change/history?region_id=${regionId}${limit ? `&limit=${limit}` : ""}`),
    statistics: (regionId: string) =>
      fetchApi<any>(`/change/statistics?region_id=${regionId}`),
  },
  reports: {
    list: (regionId?: string) =>
      fetchApi<any[]>(`/api/reports${regionId ? `?region_id=${regionId}` : ""}`),
    get: (id: string) => fetchApi<any>(`/api/reports/${id}`),
    generate: (changeId: string) =>
      fetchApi<any>("/api/reports/generate", {
        method: "POST",
        body: JSON.stringify({ change_id: changeId }),
      }),
  },
  alerts: {
    list: (params?: { severity?: string; read?: string }) => {
      const query = params
        ? "?" + new URLSearchParams(params).toString()
        : "";
      return fetchApi<any[]>(`/api/alerts${query}`);
    },
    markRead: (id: string) =>
      fetchApi<any>(`/api/alerts/${id}/read`, { method: "PUT" }),
    markAllRead: () =>
      fetchApi<any>("/api/alerts/read-all", { method: "PUT" }),
    delete: (id: string) =>
      fetchApi<any>(`/api/alerts/${id}`, { method: "DELETE" }),
  },
  stats: {
    get: () => fetchApi<any>("/api/stats"),
  },
  satellite: {
    search: (data: { region_id: number; start_date: string; end_date: string; max_cloud_cover?: number; max_results?: number }) =>
      fetchApi<any>("/api/satellite/search", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    fetch: (data: { region_id: number; start_date: string; end_date: string; max_cloud_cover?: number; max_results?: number }) =>
      fetchApi<any>("/api/satellite/fetch", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    list: (regionId: string) => fetchApi<any>(`/api/satellite/images/${regionId}`),
    metadata: (imageId: string) => fetchApi<any>(`/api/satellite/metadata/${imageId}`),
    download: (imageId: string) =>
      fetchApi<any>(`/api/satellite/download/${imageId}`, { method: "POST" }),
    driveHealth: () => fetchApi<any>("/satellite/drive/health"),
    driveReauthStart: () =>
      fetchApi<{ url: string; instructions: string }>(
        "/satellite/drive/reauth/start",
        { method: "POST" }
      ),
    driveReauthComplete: (code: string) =>
      fetchApi<any>("/satellite/drive/reauth/complete", {
        method: "POST",
        body: JSON.stringify({ code }),
      }),
  },
  processing: {
    indices: (data: { image_id: string; indices?: string[] }) =>
      fetchApi<any>("/process/indices", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    tiles: (imageId: string, indexName: string = "NDVI") =>
      fetchApi<any>(`/process/tiles?image_id=${imageId}&index_name=${indexName}`, {
        method: "POST",
      }),
    analyze: (data: { image_url: string; region_id: string; operations?: string[] }) =>
      fetchApi<any>("/process/analyze", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    cached: (imageId: string) =>
      fetchApi<{ image_id: string; cached: boolean }>(`/process/cached/${imageId}`),
    state: (imageId: string) =>
      fetchApi<ImageProcessState>(`/process/state/${imageId}`),
    cachedIndex: (imageId: string, indexName: string) =>
      fetchApi<any>(`/process/cached/${imageId}/${indexName}`),
    health: () => fetchApi<any>("/process/health"),
  },
  weather: {
    get: (regionId: string) =>
      fetchApi<any>(`/weather/${regionId}`),
    fetch: (data: { region_id: number; latitude: number; longitude: number; start_date: string; end_date: string }) =>
      fetchApi<any>("/weather/fetch", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    current: (regionId: string, latitude: number, longitude: number) =>
      fetchApi<any>(`/weather/${regionId}/current?latitude=${latitude}&longitude=${longitude}`),
  },
};

export function setToken(token: string) {
  localStorage.setItem("token", token);
}

export function clearToken() {
  localStorage.removeItem("token");
}

export function isLoggedIn(): boolean {
  return !!getToken();
}

export interface ImageProcessState {
  image_id: string;
  exists_in_db: boolean;
  downloaded: boolean;
  computed: boolean;
  computed_count: number;
  tile_storage: string | null;
  cleanup_status: "deleted" | null;
  size_bytes: number | null;
  freed_bytes: number | null;
  last_computed_at: string | null;
  last_cleanup_at: string | null;
}
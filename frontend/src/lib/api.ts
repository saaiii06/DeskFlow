import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: { "Content-Type": "application/json" },
});
api.interceptors.request.use((c) => {
  const token = localStorage.getItem("deskflow_token");
  if (token) c.headers.Authorization = `Bearer ${token}`;
  return c;
});
api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (e.response?.status === 401) {
      localStorage.removeItem("deskflow_token");
      if (!location.pathname.startsWith("/login")) location.href = "/login";
    }
    return Promise.reject(e);
  },
);
export const messageOf = (e: unknown) =>
  axios.isAxiosError(e)
    ? e.response?.data?.message || e.message
    : "Something went wrong";

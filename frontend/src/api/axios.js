import axios from "axios";

const api = axios.create({
  baseURL: `${(import.meta.env.VITE_API_URL ?? "http://localhost:8008").replace(/\/+$/, "")}/api/v1`,
  withCredentials: true,
});

/** The API's message for a failed request, or a generic one. */
export const errorMessage = (error) =>
  error?.response?.data?.error?.message ?? "Something went wrong. Try again.";

export default api;

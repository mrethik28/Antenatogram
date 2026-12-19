/** The API's base URL, e.g. http://localhost:8008/api/v1. */
export const API_URL = `${(import.meta.env.VITE_API_URL ?? "http://localhost:8008").replace(/\/+$/, "")}/api/v1`;

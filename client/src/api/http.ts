import axios from 'axios';

/** `/api` is proxied to the Express server by vite.config.ts. */
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE ?? '/api',
  headers: { 'Content-Type': 'application/json' },
});

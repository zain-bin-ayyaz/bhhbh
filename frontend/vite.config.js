import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Every request to /api is forwarded to the backend.
// In Docker the backend is reachable at http://backend:5000,
// on your own machine at http://localhost:5000.
const API_TARGET = process.env.API_TARGET || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    proxy: { '/api': API_TARGET },
  },
});

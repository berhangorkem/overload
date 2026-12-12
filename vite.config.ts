import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Phase 0 stub. Package D completes this (PWA, __APP_VERSION__ define).
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify('dev'),
  },
});

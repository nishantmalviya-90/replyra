import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { SITE } from './src/lib/site.ts';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Puts the project name from src/lib/site.ts into index.html
    { name: 'app-name', transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', SITE.name) },
  ],
  server: {
    port: 5173,
    // The browser talks only to Vite. Vite passes API and live-update traffic to Express.
    proxy: {
      '/api': 'http://localhost:4000',
      '/socket.io': { target: 'http://localhost:4000', ws: true },
    },
  },
});

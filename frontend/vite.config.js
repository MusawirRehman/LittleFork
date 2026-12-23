import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    warmup: {
      clientFiles: [
        './src/main.jsx',
        './src/App.jsx',
        './src/components/AdminWorkspace.jsx',
        './src/components/ReceiptModal.jsx',
        './src/pages/InfoPage.jsx',
      ],
    },
    proxy: {
      '/api': 'http://localhost:4000',
      '/health': 'http://localhost:4000',
      '/robots.txt': 'http://localhost:4000',
      '/sitemap.xml': 'http://localhost:4000',
    },
  },
});

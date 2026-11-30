import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const API_PORT = Number(process.env.HELIOS_API_PORT ?? 8787);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': `http://localhost:${API_PORT}`,
    },
  },
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        // Keep the heavy 3D libraries in a separate, cacheable chunk.
        manualChunks: (id: string) =>
          /node_modules[\\/](three|@react-three|postprocessing)/.test(id) ? 'three-vendor' : undefined,
      },
    },
  },
});

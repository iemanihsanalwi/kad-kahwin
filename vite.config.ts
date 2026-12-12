import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ['html2canvas', 'dompurify', 'canvg'],
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      external: ['html2canvas', 'dompurify', 'canvg'],
      output: {
        manualChunks: {
          'export-vendor': ['jspdf', 'html-to-image'],
        },
      },
    },
  },
});

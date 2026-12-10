import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

// The service's HTML shell loads main.js and assets/main.css from
// /static/teacher/ (e2xgrader_core/service/shell.py), so the names are fixed
// and unhashed. The service sends them with Cache-Control: no-cache.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@api': path.resolve(import.meta.dirname, 'src/api'),
      '@components': path.resolve(import.meta.dirname, 'src/components'),
      '@domain': path.resolve(import.meta.dirname, 'src/domain'),
      '@hooks': path.resolve(import.meta.dirname, 'src/hooks')
    }
  },
  build: {
    sourcemap: true,
    outDir: path.resolve(
      import.meta.dirname,
      '../e2xgrader_teacher/service/static/teacher-ui'
    ),
    emptyOutDir: true,
    rolldownOptions: {
      input: path.resolve(import.meta.dirname, 'src/main.tsx'),
      output: {
        entryFileNames: 'main.js',
        chunkFileNames: 'chunks/[name].js',
        assetFileNames: 'assets/[name].[ext]'
      }
    }
  }
});

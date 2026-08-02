import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        entryFileNames: 'bundle.js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name].[ext]'
      },
      external: ['fs', 'path', 'crypto'] // Electron built-ins
    }
  },
  base: './', // مهم لتعمل المسارات بشكل صحيح في Electron
});

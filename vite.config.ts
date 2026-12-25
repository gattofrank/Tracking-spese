import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './': il sito funziona anche in una sottocartella (GitHub Pages: /Tracking-spese/)
export default defineConfig({
    base: './',
    plugins: [react()],
});

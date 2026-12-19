import { defineConfig } from 'vite';
import { paginasEstaticas } from './seo/plugin.ts';

// base relativo: o mesmo build funciona em usuario.github.io/qualquer-repositorio/
export default defineConfig({
  base: './',
  plugins: [paginasEstaticas()],
  build: { chunkSizeWarningLimit: 700 },
});

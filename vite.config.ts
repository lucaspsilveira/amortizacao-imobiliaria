import { defineConfig } from 'vite';

// base relativo: o mesmo build funciona em usuario.github.io/qualquer-repositorio/
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 700 },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relativa: il sito statico funziona da qualsiasi percorso (hosting statico, anteprima come artefatto)
export default defineConfig({
  base: './',
  plugins: [react()],
  // prodotti reali: spenti nel sito, accesi nei test (vedi src/model/features.ts)
  define: { __REAL_PRODUCTS__: JSON.stringify(process.env.VITE_REAL_PRODUCTS === '1' || !!process.env.VITEST) },
  build: {
    chunkSizeWarningLimit: 1500,
    // per l'anteprima Artifact serve un unico file JS (npm run build:artifact)
    ...(process.env.ARTIFACT ? { outDir: 'dist-artifact-src', rollupOptions: { output: { inlineDynamicImports: true } }, assetsInlineLimit: 1e8 } : {}),
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as never);

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vercel-ready. Static output in /dist.
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        // Only list packages the app actually imports. Naming an unused
        // package here (drei, gsap) forces Rollup to pull it into the graph,
        // shipping hundreds of KB of dead code to every visitor.
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber'],
          motion: ['framer-motion'],
        },
      },
    },
  },
});

/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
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
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // The 3D layer is excluded deliberately: WebGL and GLSL cannot run in
      // jsdom, so any "coverage" here would be meaningless. It is verified by
      // the production build and by manual QA instead.
      exclude: [
        'src/three/**',
        'src/test/**',
        'src/main.tsx',
        '**/*.d.ts',
        'src/data/**',
      ],
    },
  },
});

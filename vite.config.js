import { defineConfig } from 'vite'

// Relative base so the built bundle works from a file server, a subpath
// (GitHub Pages project sites) or the repo root without reconfiguration.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
})

import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Two build modes:
//   vite build                 → dist/        normal multi-file bundle
//   vite build --mode single   → dist-single/ one self-contained .html
//
// The single-file build inlines every script, style and asset so the result
// runs by double-clicking it — no server, no install, no network.
export default defineConfig(({ mode }) => {
  const single = mode === 'single'

  return {
    base: './',
    plugins: single ? [viteSingleFile({ removeViteModuleLoader: true })] : [],
    build: {
      target: 'es2022',
      outDir: single ? 'dist-single' : 'dist',
      emptyOutDir: true,
      assetsInlineLimit: single ? 100_000_000 : 0,
      cssCodeSplit: !single,
      reportCompressedSize: false,
      chunkSizeWarningLimit: single ? 4000 : 700,
      rollupOptions: single
        ? { output: { inlineDynamicImports: true } }
        : { output: { manualChunks: { three: ['three'] } } },
    },
    server: {
      host: true,
      port: 5173,
    },
  }
})

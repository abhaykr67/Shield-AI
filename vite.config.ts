import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
import manifest from './manifest.json'

export default defineConfig({
  plugins: [
    react(),
    crx({ manifest }),
    {
      // The text model's library needs its own WebAssembly file, served from inside the extension
      name: 'bundle-text-model-runtime',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'ort/ort-wasm-simd.wasm',
          source: readFileSync('node_modules/@xenova/transformers/dist/ort-wasm-simd.wasm'),
        })
      },
    },
  ],
  build: {
    target: 'esnext',
    modulePreload: false,
    rollupOptions: {
      input: {
        popup: 'popup.html',
        options: 'options.html',
        warning: 'warning.html',
      },
    },
  },
  optimizeDeps: {
    exclude: ['onnxruntime-web', '@xenova/transformers', 'tesseract.js'],
  },
  worker: {
    format: 'es',
  },
})

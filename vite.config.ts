import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
import manifest from './manifest.json' with { type: 'json' }

// OCR runs offline, so its program and English data ship inside the extension
const OCR_FILES = [
  'tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
]

export default defineConfig({
  plugins: [
    react(),
    crx({ manifest }),
    {
      name: 'bundle-ocr',
      generateBundle() {
        for (const file of OCR_FILES) {
          this.emitFile({
            type: 'asset',
            fileName: `ocr/${file.split('/').pop()}`,
            source: readFileSync(`node_modules/${file}`),
          })
        }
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
        welcome: 'welcome.html',
        offscreen: 'offscreen.html',
      },
    },
  },
  optimizeDeps: {
    exclude: ['tesseract.js'],
  },
  worker: {
    format: 'es',
  },
})

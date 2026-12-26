import { defineConfig } from 'cf/config'

// Static files only: Vite builds the studio into dist/, and there is no Worker script.
export default defineConfig({
  worker: {
    name: 'dude',
    compatibilityDate: '2026-12-25',
    domains: ['dude.chrispappas.dev'],
    workersDev: false,
    previewUrls: false,
  },
})

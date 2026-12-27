import { rmSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'clean-docs-assets',
      apply: 'build',
      buildStart: () => rmSync('docs/assets', { recursive: true, force: true }),
    },
  ],
  build: {
    outDir: 'docs',
    emptyOutDir: false,
  },
})

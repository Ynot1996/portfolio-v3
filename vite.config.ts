import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { plain } from './src/plain.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // For whoever reads the page without running it
    { name: 'plain', transformIndexHtml: (html) => html.replace('<!-- plain -->', plain) },
  ],
})

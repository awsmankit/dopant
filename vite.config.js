import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages serves the site from /dopant/. The dev server stays at / so local tools keep working.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/dopant/' : '/',
  plugins: [react(), tailwindcss()],
}))

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The 3D preview loads as its own chunk, and three.js alone is over the default limit.
  build: { chunkSizeWarningLimit: 700 },
})

import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api/identity': {
        target: 'https://identitytoolkit.googleapis.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/identity/, ''),
      },
      '/api/securetoken': {
        target: 'https://securetoken.googleapis.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/securetoken/, ''),
      },
      '/api/firestore': {
        target: 'https://firestore.googleapis.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/firestore/, ''),
      },
    },
  },
})

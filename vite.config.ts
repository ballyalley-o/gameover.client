import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target:
          process.env.GAMEOVER_API_TARGET ||
          loadEnv(mode, process.cwd(), 'GAMEOVER_').GAMEOVER_API_TARGET ||
          'http://127.0.0.1:3007',
        changeOrigin: true,
      },
    },
  },
  resolve: {
    tsconfigPaths: true,
    alias: [
      {
        find: /^gameover\/(.*)$/,
        replacement: path.resolve(__dirname, 'src/config/$1'),
      },
      {
        find: 'gameover.design',
        replacement: path.resolve(__dirname, 'src/design/token/css/global.css'),
      },
      {
        find: 'gameover.design-token',
        replacement: path.resolve(
          __dirname,
          'src/design/token/css/generated.css'
        ),
      },
    ],
  },
}))

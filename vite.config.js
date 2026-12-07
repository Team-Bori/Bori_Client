import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// 백엔드 CORS 기본 허용 출처가 localhost:3000·5173이라 5173에서 띄운다.
// /api·/ws를 백엔드로 넘겨서 같은 출처가 되게 한다(세션 쿠키가 그대로 오간다).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.BORI_API || 'http://localhost:18181'
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': target,
        '/ws': { target, ws: true },
      },
    },
  }
})

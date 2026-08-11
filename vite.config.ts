// @ts-ignore
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {

  const env = loadEnv(mode, '.', '');

  const isDev = mode === 'development';

  return {
    plugins: [react()],

    server: isDev
      ? {
          port: 3000,
          host: '0.0.0.0',
          proxy: {
              '/api': {
                target: 'http://127.0.0.1:3001',
                changeOrigin: true,
                secure: false,
              },
              // Profile photos are served by Express outside the /api prefix.
              // Proxy them in development so PDF exports can fetch and embed
              // the same uploaded agent image shown in the dashboard.
              '/uploads': {
                target: 'http://127.0.0.1:3001',
                changeOrigin: true,
                secure: false,
              },
            },

        }
      : undefined, // 👈 IMPORTANT: no server config in prod

    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },

    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});

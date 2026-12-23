import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = (env.API_PROXY_TARGET || 'http://127.0.0.1:3000').trim().replace(/\/+$/, '');
  const proxy = { '/api': { target } };
  return { plugins: [vue(), tailwindcss()], server: { proxy }, preview: { proxy } };
});

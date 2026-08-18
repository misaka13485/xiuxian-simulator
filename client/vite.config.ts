import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

/**
 * Vite 构建配置。
 * - 本地运行版：无后端，纯静态产物。`base: './'` 保证 dist 目录可直接双击 / 任意静态服务器打开。
 * - 规则引擎与本地 GM 全部运行在浏览器端，不依赖任何服务端接口。
 */
export default defineConfig({
  plugins: [vue()],
  // 相对路径，方便产物以 file:// 或任意子路径部署
  base: './',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
  server: {
    port: 5173,
    host: true,
  },
  // 本地运行版没有后端 API；若未来接入 LLM 提供商，可在此配置代理避免 CORS
  // server: { proxy: { '/api': 'http://localhost:3000' } },
});

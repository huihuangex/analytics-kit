import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [vue()],
    resolve: {
        alias: {
            '@huihuangex/analytics-core/client': fileURLToPath(new URL('../core/src/client.ts', import.meta.url)),
            '@huihuangex/analytics-core': fileURLToPath(new URL('../core/src/index.ts', import.meta.url))
        }
    },
    build: {
        lib: {
            entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
            formats: ['es'],
            fileName: 'index'
        },
        rollupOptions: {
            // 产物自包含：core 纯逻辑打进单文件，业务项目只安装 analytics-vue；Vue 由宿主提供
            external: ['vue']
        }
    }
});
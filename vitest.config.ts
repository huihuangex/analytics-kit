import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [vue(), react()],
    resolve: {
        alias: {
            '@huihuangex/analytics-core/client': fileURLToPath(new URL('./packages/core/src/client.ts', import.meta.url)),
            '@huihuangex/analytics-core/geo': fileURLToPath(new URL('./packages/core/src/geo.ts', import.meta.url)),
            '@huihuangex/analytics-core': fileURLToPath(new URL('./packages/core/src/index.ts', import.meta.url)),
            '@huihuangex/analytics-vue': fileURLToPath(new URL('./packages/vue/src/index.ts', import.meta.url)),
            '@huihuangex/analytics-react': fileURLToPath(new URL('./packages/react/src/index.ts', import.meta.url))
        }
    },
    test: {
        include: ['packages/**/tests/**/*.spec.ts', 'packages/**/tests/**/*.spec.tsx'],
        environment: 'node'
    }
});
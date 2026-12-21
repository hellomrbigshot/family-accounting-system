import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { VantResolver } from '@vant/auto-import-resolver'
import { VitePWA } from 'vite-plugin-pwa'
import { version } from './src/version.json'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      dts: true,
      imports: [
        'vue',
        'vue-router',
        'pinia',
        {
          from: 'pinia',
          imports: ['defineStore', 'storeToRefs'],
          type: true,
        },
        {
          from: 'vue-router',
          imports: ['RouteLocationRaw', 'RouteRecordRaw', 'useRouter', 'useRoute'],
          type: true,
        },
        {
          'js-cookie': [
            ['default', 'Cookies']
          ]
        },
        {
          'dayjs': [
            ['default', 'dayjs']
          ]
        },
        {
          'localforage': [
            ['default', 'localForage']
          ]
        },
        {
          'axios': [
            ['default', 'axios']
          ]
        }
      ],
      resolvers: [VantResolver()],
    }),
    Components({
      resolvers: [VantResolver()]
    }),
    // 版本号随新 worker 一起下载，离线时也能识别实际等待中的版本。
    {
      name: 'pwa-worker-version',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'pwa-version.js',
          source: `self.addEventListener('message', event => {
            if (event.data?.type === 'GET_VERSION') event.ports[0]?.postMessage(${JSON.stringify(version)})
          })`
        })
      }
    },
    VitePWA({
      registerType: 'prompt',
      workbox: {
        importScripts: ['/pwa-version.js'],
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^icon$/],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https?:\/\/.*\/api\/.*/,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /^https?:\/\/.*\.(png|jpg|jpeg|svg|gif|webp)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
              },
            },
          },
          {
            urlPattern: /^https?:\/\/.*\.(woff|woff2|ttf|eot)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 24 * 60 * 60, // 60 days
              },
            },
          },
        ],
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: true,
      },
      // index.html 在开发和生产环境共用 public/manifest.json。
      manifest: false,
      devOptions: {
        enabled: false,
        type: 'module'
      },
      includeAssets: ['manifest.json'],
      injectRegister: false // 由更新组件注册，只有用户确认的窗口才刷新
    })
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5180,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    chunkSizeWarningLimit: 1200,
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'vue-vendor': ['vue', 'vue-router', 'pinia'],
          'vant-vendor': ['vant'],
          'echarts-vendor': ['echarts'],
        },
      },
    },
  },
})

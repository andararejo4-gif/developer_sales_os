import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import fsSync from 'node:fs';
import { APK_DOWNLOAD_PATHS, isApkDownloadRequest, resolveApkFilePath } from './server/apk-download';

function apkDownloadPlugin(): Plugin {
  const serveApk = (req: { url?: string }, res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b?: string) => void }, next: () => void) => {
    const pathname = String(req.url || '').split('?')[0];
    if (!isApkDownloadRequest(pathname)) {
      next();
      return;
    }
    const filePath = APK_DOWNLOAD_PATHS.has(pathname) ? resolveApkFilePath() : null;
    if (!filePath) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end('APK tidak ditemukan');
      return;
    }
    const stat = fsSync.statSync(filePath);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="DeveloperSalesOS.apk"');
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('Cache-Control', 'no-cache');
    fsSync.createReadStream(filePath).pipe(res as unknown as NodeJS.WritableStream);
  };

  return {
    name: 'apk-download',
    configureServer(server) {
      server.middlewares.use(serveApk);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveApk);
    },
  };
}

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3040',
        changeOrigin: true,
      },
      '/c': {
        target: 'http://127.0.0.1:3040',
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
          if (id.includes('lucide-react')) return 'vendor-lucide';
          if (id.includes('docx')) return 'vendor-docx';
          if (id.includes('leaflet')) return 'vendor-leaflet';
          if (id.includes('gsap') || id.includes('lenis')) return 'vendor-motion';
          if (id.includes('qrcode')) return 'vendor-qrcode';
          if (id.includes('three')) return 'vendor-three';
          return 'vendor-misc';
        },
      },
    },
  },
  plugins: [
    apkDownloadPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192.png', 'pwa-512.png', 'pwa-maskable-512.png'],
      manifest: {
        name: 'Developer Sales OS',
        short_name: 'DevSalesOS',
        description: 'Dashboard performa CRM Developer Sales OS — PT Andara Rejo Makmur.',
        lang: 'id',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F5F2EB',
        theme_color: '#B45309',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/c\//, /^\/download\//, /^\/downloads\//],
        runtimeCaching: [
          {
            urlPattern: /\.(?:png|jpg|jpeg|webp|gif|ico)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'dsos-images-v1',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 14 * 24 * 60 * 60,
              },
            },
          },
          {
            urlPattern: /^\/api\//,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
});

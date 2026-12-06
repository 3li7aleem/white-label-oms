import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const rootPkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      root: path.resolve(__dirname).replace(/\\/g, '/'),
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), {
        name: 'desktop-public-connection',
        generateBundle() {
          const url = env.VITE_SUPABASE_URL;
          const anonKey = env.VITE_SUPABASE_ANON_KEY;
          if (!url || !anonKey) return;
          const publicKey = anonKey.startsWith('sb_publishable_') ||
            JSON.parse(Buffer.from(anonKey.split('.')[1] || '', 'base64url').toString() || '{}').role === 'anon';
          if (!publicKey) throw new Error('Desktop connection requires a public Supabase client credential');
          this.emitFile({ type: 'asset', fileName: 'desktop-public-connection.json', source: JSON.stringify({ url, anonKey }) });
        }
      }],
      css: {
        postcss: {
          plugins: [
            tailwindcss(path.resolve(__dirname, 'tailwind.config.cjs')),
            autoprefixer(),
          ],
        },
      },
      build: {
        rollupOptions: {
          output: {
            manualChunks: {
              'vendor-react': ['react', 'react-dom'],
              'vendor-charts': ['recharts'],
              'vendor-motion': ['motion/react'],
              'vendor-pdf': ['jspdf', 'html2canvas'],
              'vendor-icons': ['lucide-react'],
            },
          },
        },
      },
      define: {
        '__APP_VERSION__': JSON.stringify(rootPkg.version),
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});

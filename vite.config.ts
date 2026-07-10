import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import commonjs from 'vite-plugin-commonjs';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', 'VITE_');
    
    return {
      server: {
        port: 3002,
        host: '0.0.0.0',
      },
      plugins: [
        commonjs(),
        react()
      ],
      define: {
        // Legacy support for old API_KEY references
        'process.env.API_KEY': JSON.stringify(env.VITE_GEMINI_API_KEY || env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.VITE_GEMINI_API_KEY || env.GEMINI_API_KEY),
        // Build-time environment variables
        '__ENV__': JSON.stringify({
          env: mode,
          geminiKey: env.VITE_GEMINI_API_KEY,
          appUrl: env.VITE_APP_URL || 'http://localhost:3002',
          contractAddress: env.VITE_CONTRACT_ADDRESS,
          baseRpcUrl: env.VITE_BASE_RPC_URL,
          baseChainId: env.VITE_BASE_CHAIN_ID || '84532',
          imageWorkerUrl: env.VITE_IMAGE_WORKER_URL,
          debug: env.VITE_DEBUG === 'true',
          enableEruda: env.VITE_ENABLE_ERUDA === 'true',
        })
      },
      build: {
        outDir: 'dist',
        sourcemap: mode !== 'production',
        chunkSizeWarningLimit: 1000,
        rollupOptions: {
          output: {
            manualChunks: (id) => {
              // Split vendor bundles to enable better caching
              if (id.includes('node_modules/react') || id.includes('node_modules/@react')) {
                return 'react-vendor';
              }
              if (id.includes('node_modules/ethers')) {
                return 'web3';
              }
              if (id.includes('node_modules/firebase')) {
                return 'firebase';
              }
              if (id.includes('node_modules/@mui')) {
                return 'mui';
              }
              // Keep other node_modules in a separate vendor chunk
              if (id.includes('node_modules/')) {
                return 'vendor';
              }
            },
            // Configure chunk file naming for cache busting
            chunkFileNames: (chunkInfo) => {
              const facadeModuleId = chunkInfo.facadeModuleId
                ? chunkInfo.facadeModuleId.split('/').pop().split('.')[0]
                : 'chunk';
              return `chunks/[name]-[hash].js`;
            },
            entryFileNames: 'assets/[name]-[hash].js',
            assetFileNames: 'assets/[name]-[hash][extname]'
          }
        }
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});

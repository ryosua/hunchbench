/// <reference types="vitest" />
import { defineConfig as defineViteConfig, mergeConfig } from 'vite'
import { defineConfig as defineVitestConfig } from 'vitest/config'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tsconfigPaths from 'vite-tsconfig-paths'

const viteConfig = defineViteConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tsconfigPaths()],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    proxy: {
      '/graphql': process.env.HUNCHBENCH_API_ORIGIN ?? 'http://localhost:4000',
    },
  },
})

const vitestConfig = defineVitestConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    // You might want to disable CSS parsing if it's causing issues
    // css: false,
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/cypress/**',
      '**/.{idea,git,cache,output,temp}/**',
      '**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build}.config.*',
    ],
  },
})

// https://vitejs.dev/config/
export default mergeConfig(viteConfig, vitestConfig)

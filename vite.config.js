import { defineConfig } from 'vite'
import glsl from 'vite-plugin-glsl'

export default defineConfig({
  plugins: [glsl()],
  server: {
    port: 3000,
    open: true
  },
  build: {
    target: 'esnext',
    minify: 'terser',
    terserOptions: {
      compress: { drop_console: true, drop_debugger: true }
    },
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('three')) return 'three'
          if (id.includes('cannon-es')) return 'physics'
          if (id.includes('gsap')) return 'animation'
        }
      }
    }
  },
  optimizeDeps: {
    include: ['three', 'cannon-es', 'gsap']
  }
})
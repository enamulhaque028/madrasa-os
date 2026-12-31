import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Relative base: the same build works at /madrasa-os/ on GitHub Pages and at any other address.
export default defineConfig({
  base: './',
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  plugins: [react()],
  // Chrome 109 is the last Chrome for Windows 7.
  build: { target: ['chrome109', 'firefox115', 'safari16'] },
  test: {
    projects: [
      { extends: true, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      // These talk to a real database emulator, which can pause for seconds on a busy machine such as GitHub's.
      { extends: true, test: { name: 'rules', include: ['tests/rules/**/*.test.ts'], fileParallelism: false, testTimeout: 30_000, hookTimeout: 30_000 } },
    ],
  },
})

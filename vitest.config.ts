import { defineConfig } from 'vitest/config'
import react from '@testing-library/react/vitest'

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    alias: {
      '@': '/app',
    },
    // Include all .test.ts and .test.tsx files
    include: ['**/*.test.ts', '**/*.test.tsx'],
    // Exclude storyfile and e2e test patterns
    exclude: ['node_modules', '.next', '/out'],
  },
  // Resolve the @ alias
  resolve: {
    alias: {
      '@': '/app',
    },
  },
})
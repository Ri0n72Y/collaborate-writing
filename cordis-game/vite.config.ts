import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import schema from './tools/balance/schema.json'
import { validate } from './tools/balance/validate.mjs'

// Validate the same bytes Vite will turn into the read-only game snapshot.
export default defineConfig({
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/tools/balance/**'] } },
  plugins: [react(), {
    name: 'validate-balance',
    enforce: 'pre',
    transform(source, id) {
      if (!id.endsWith('.json') || !id.includes('/balance/')) return
      const entry = Object.entries(schema).find(([, spec]) => id.endsWith('/balance/' + spec.path))
      if (entry) validate(entry[0], JSON.parse(source))
    },
  }],
  build: { target: 'es2024' },
})

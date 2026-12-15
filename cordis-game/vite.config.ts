import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { validate } from './tools/balance/validate.mjs'

// Validate the same bytes Vite will turn into the read-only game snapshot.
export default defineConfig({
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/tools/balance/**'] } },
  plugins: [react(), {
    name: 'validate-balance',
    enforce: 'pre',
    transform(source, id) {
      if (id.endsWith('/balance.json')) validate(JSON.parse(source))
    },
  }],
  build: { target: 'es2024' },
})

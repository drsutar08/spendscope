import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

/**
 * Content Security Policy for the built site. Everything (code, the pdf.js worker, the Inter font) is served from
 * this origin and statements are read in the browser, so the page needs no other origin: connect-src 'self' means
 * even injected script could not send statement data anywhere. No 'unsafe-eval'; pdf.js runs with
 * isEvalSupported: false. Inline styles are allowed for React style props and chart attributes.
 * Added only to the production build: Vite's dev server injects inline scripts for hot reload.
 * frame-ancestors cannot be set in a <meta> tag; public/_headers sends it (and the same CSP) as real headers.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function cspMeta(): Plugin {
  return {
    name: 'spendscope-csp',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
  };
}

export default defineConfig({
  // Relative asset URLs, so the same build works at a domain root or under a sub-path such as GitHub Pages' /spendscope/.
  base: './',
  plugins: [react(), cspMeta()],
  resolve: {
    alias: {
      '@bsa/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
    },
  },
  build: { target: 'es2022' },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
});

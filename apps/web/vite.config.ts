import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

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

/**
 * pdf.js character maps (CJK and other predefined encodings) and standard font data (for PDFs that do not embed
 * Helvetica, Times and the like), served at pdfjs/cmaps/ and pdfjs/standard_fonts/. pdf.js fetches a file only when
 * a PDF needs it. Same origin, so the CSP's connect-src 'self' allows it.
 */
function pdfjsData(): Plugin {
  const pkg = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));
  const dirs = ['cmaps', 'standard_fonts'];
  const files = () =>
    dirs.flatMap((d) => readdirSync(join(pkg, d)).filter((n) => !n.startsWith('LICENSE')).map((n) => ({ d, n })));
  return {
    name: 'spendscope-pdfjs-data',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = req.url?.match(/\/pdfjs\/(cmaps|standard_fonts)\/([\w.-]+)$/);
        if (!m) return next();
        try {
          res.setHeader('Content-Type', 'application/octet-stream');
          res.end(readFileSync(join(pkg, m[1], m[2])));
        } catch {
          next();
        }
      });
    },
    generateBundle() {
      for (const { d, n } of files()) this.emitFile({ type: 'asset', fileName: `pdfjs/${d}/${n}`, source: readFileSync(join(pkg, d, n)) });
    },
  };
}

export default defineConfig({
  // Relative asset URLs, so the same build works at a domain root or under a sub-path such as GitHub Pages' /spendscope/.
  base: './',
  plugins: [react(), cspMeta(), pdfjsData()],
  resolve: {
    alias: {
      '@bsa/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    // The app, plus the privacy policy and terms pages (same CSP, font and styles, none of the app's code).
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        privacy: fileURLToPath(new URL('privacy.html', import.meta.url)),
        terms: fileURLToPath(new URL('terms.html', import.meta.url)),
      },
    },
  },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
});

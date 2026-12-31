import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { brotliCompress, gzip, createBrotliCompress, createGzip } from 'node:zlib';
import { promisify } from 'node:util';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { config } from './config.js';
import { authRoutes, sessionKeyForToken } from './auth.js';
import { botRoutes } from './routes/bots.js';
import { HttpError } from './errors.js';

const BODY_LIMIT = 1024 * 1024;
const RATE_LIMIT_WINDOW = '1 minute';
const RATE_LIMIT_MAX = 300;
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const INLINE_SCRIPT_PATTERN = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
const brotliCompressAsync = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

function inlineScriptHashes(html) {
  const hashes = [];
  for (const match of html.matchAll(INLINE_SCRIPT_PATTERN)) {
    const source = match[1];
    if (!source.trim()) continue;
    const digest = crypto.createHash('sha256').update(source, 'utf8').digest('base64');
    hashes.push(`'sha256-${digest}'`);
  }
  return hashes;
}

function contentSecurityPolicy(scriptHashes) {
  return [
    "default-src 'self'",
    ["script-src 'self'", ...scriptHashes].join(' '),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; ');
}

function isAllowedOrigin(origin, ownOrigin, publicOrigin) {
  if (typeof origin !== 'string' || !origin || origin === 'null') return false;
  try {
    const normalized = new URL(origin).origin;
    return normalized === new URL(publicOrigin).origin || normalized === new URL(ownOrigin).origin;
  } catch {
    return false;
  }
}

const DOCS_TITLE = 'Zharforge Docs: Discord Bot Flow JSON Reference';
const DOCS_DESCRIPTION = 'Reference for Zharforge bot flows: triggers, actions, buttons, variables, limits and the zharforge-flows JSON format, with complete importable examples.';

function robotsTxt(publicOrigin) {
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /docs',
    'Disallow: /app',
    'Disallow: /api/',
    'Disallow: /callback',
    '',
    `Sitemap: ${publicOrigin}/sitemap.xml`,
    ''
  ].join('\n');
}

function sitemapXml(publicOrigin) {
  const lastmod = new Date().toISOString().slice(0, 10);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    `    <loc>${publicOrigin}/</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>1.0</priority>',
    '  </url>',
    '  <url>',
    `    <loc>${publicOrigin}/docs</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>0.8</priority>',
    '  </url>',
    '</urlset>',
    ''
  ].join('\n');
}

function docsPage(html, publicOrigin) {
  const docsUrl = `${publicOrigin}/docs`;
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${DOCS_TITLE}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${DOCS_DESCRIPTION}" />`)
    .replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${docsUrl}" />`)
    .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${DOCS_TITLE}" />`)
    .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${DOCS_DESCRIPTION}" />`)
    .replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${docsUrl}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${DOCS_TITLE}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${DOCS_DESCRIPTION}" />`);
}

function registerErrorHandling(app) {
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      return reply.code(404).send({ error: 'Endpoint not found.' });
    }
    return reply.code(404).send({ error: 'Not found.' });
  });

  app.setErrorHandler((error, request, reply) => {
    if (reply.sent) return;
    const code = error?.code;
    if (code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      if (request.url.includes('/uploads')) {
        const megabytes = Math.round(config.maxUploadBytes / 1024 / 1024);
        return reply.code(413).send({ error: `File is too large. Maximum size is ${megabytes} MB.` });
      }
      return reply.code(413).send({ error: 'Request body is too large.' });
    }
    if (code === 'FST_ERR_CTP_INVALID_JSON_BODY' || code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      return reply.code(400).send({ error: 'Invalid JSON body.' });
    }
    if (code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE') {
      return reply.code(415).send({ error: 'Unsupported media type.' });
    }
    if (error instanceof HttpError) {
      return reply.code(error.status).send({ error: error.message });
    }
    if (Number.isInteger(error?.statusCode) && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: error.message || 'Request could not be processed.' });
    }
    if (code === 'ENOENT') {
      return reply.code(404).send({ error: 'File not found.' });
    }
    if (error?.statusCode === 429) {
      return reply.code(429).send({ error: error.message || 'Too many requests. Try again later.' });
    }
    console.error(error);
    return reply.code(500).send({ error: 'Something went wrong on the server.' });
  });
}

const STATIC_TYPES = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.gif', 'image/gif'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2']
]);

async function sendStaticFile(reply, root, relative, cacheControl) {
  const segments = String(relative || '').split(/[\\/]+/);
  if (!relative || relative.includes('\0') || segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    return reply.code(404).send({ error: 'Not found.' });
  }
  const target = path.resolve(root, relative);
  if (!target.startsWith(`${path.resolve(root)}${path.sep}`)) {
    return reply.code(404).send({ error: 'Not found.' });
  }
  let data;
  try {
    data = await fs.promises.readFile(target);
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'EISDIR') {
      return reply.code(404).send({ error: 'Not found.' });
    }
    throw error;
  }
  const extension = path.extname(target).toLowerCase();
  reply.header('Content-Type', STATIC_TYPES.get(extension) || 'application/octet-stream');
  reply.header('Cache-Control', cacheControl);
  reply.header('X-Content-Type-Options', 'nosniff');
  return reply.send(data);
}

async function registerStaticFiles(app) {
  const assetsDir = path.join(config.distDir, 'assets');
  app.get('/assets/*', async (request, reply) => {
    let relative;
    try {
      relative = decodeURIComponent(request.params['*'] || '');
    } catch {
      return reply.code(404).send({ error: 'Not found.' });
    }
    return sendStaticFile(reply, assetsDir, relative, 'public, max-age=31536000, immutable');
  });
  app.get('/favicon.svg', async (request, reply) => (
    sendStaticFile(reply, config.distDir, 'favicon.svg', 'public, max-age=86400')
  ));
  app.get('/og-image.png', async (request, reply) => (
    sendStaticFile(reply, config.distDir, 'og-image.png', 'public, max-age=86400')
  ));
}

function registerPages(app) {
  const indexPath = path.join(config.distDir, 'index.html');
  const publicOrigin = config.publicOrigin;
  let cachedHtml = null;
  let cachedCsp = null;
  let cachedDocsHtml = null;
  let cachedDocsCsp = null;
  let cachedMtimeMs = -1;

  app.get('/robots.txt', (request, reply) => (
    reply.header('Cache-Control', 'public, max-age=3600').type('text/plain; charset=utf-8').send(robotsTxt(publicOrigin))
  ));

  app.get('/sitemap.xml', (request, reply) => (
    reply.header('Cache-Control', 'public, max-age=3600').type('application/xml; charset=utf-8').send(sitemapXml(publicOrigin))
  ));

  const serveIndex = async (request, reply) => {
    try {
      const stat = await fs.promises.stat(indexPath);
      if (cachedHtml === null || stat.mtimeMs !== cachedMtimeMs) {
        const template = await fs.promises.readFile(indexPath, 'utf8');
        cachedHtml = template.replaceAll('__PUBLIC_ORIGIN__', publicOrigin);
        cachedCsp = contentSecurityPolicy(inlineScriptHashes(cachedHtml));
        cachedDocsHtml = docsPage(cachedHtml, publicOrigin);
        cachedDocsCsp = contentSecurityPolicy(inlineScriptHashes(cachedDocsHtml));
        cachedMtimeMs = stat.mtimeMs;
      }
    } catch (error) {
      if (error?.code === 'ENOENT') {
        throw new Error('Client build is missing. Run npm run build first.');
      }
      throw error;
    }
    const pathname = request.url.split('?')[0];
    const isDocs = pathname === '/docs' || pathname === '/docs/';
    reply.header('Cache-Control', 'no-cache');
    reply.header('Content-Security-Policy', isDocs ? cachedDocsCsp : cachedCsp);
    if (request.url.startsWith('/app')) {
      reply.header('X-Robots-Tag', 'noindex, nofollow');
    }
    return reply.type('text/html; charset=utf-8').send(isDocs ? cachedDocsHtml : cachedHtml);
  };

  app.get('/', serveIndex);
  app.get('/docs', serveIndex);
  app.get('/app', serveIndex);
  app.get('/app/bots/:id', serveIndex);
}

export async function createApp() {
  const app = Fastify({
    logger: false,
    trustProxy: config.trustProxy,
    bodyLimit: BODY_LIMIT
  });
  const publicOrigin = config.publicOrigin;

  app.addContentTypeParser('*', { parseAs: 'buffer' }, (request, payload, done) => {
    done(null, payload);
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    xFrameOptions: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginEmbedderPolicy: false
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    global: true,
    max: RATE_LIMIT_MAX,
    timeWindow: RATE_LIMIT_WINDOW,
    keyGenerator: (request) => {
      const session = sessionKeyForToken(request.cookies?.rf_session);
      return session ? `session:${session}` : `ip:${request.ip}`;
    },
    errorResponseBuilder: (request, context) => {
      const error = new Error(`Too many requests. Try again in ${context.after}.`);
      error.statusCode = 429;
      return error;
    }
  });

  app.addHook('onRequest', async (request, reply) => {
    if (!UNSAFE_METHODS.has(request.method) || !request.url.startsWith('/api/')) return;
    const ownOrigin = `${request.protocol}://${request.headers.host}`;
    const fetchSite = request.headers['sec-fetch-site'];
    if (fetchSite === 'cross-site' || !isAllowedOrigin(request.headers.origin, ownOrigin, publicOrigin)) {
      return reply.code(403).send({ error: 'Cross-site request blocked.' });
    }
  });

  app.addHook('onSend', async (request, reply, payload) => {
    const contentType = String(reply.getHeader('content-type') || '');
    const accepts = String(request.headers['accept-encoding'] || '');
    const compressible = /^(text\/|application\/(json|xml|javascript))/.test(contentType);
    const hasRange = Boolean(request.headers.range) || reply.statusCode === 206;
    const acceptsBrotli = /(?:^|,)\s*br(?:\s*;\s*q=(?!0(?:\.0*)?)[0-9.]+)?(?:\s*,|$)/i.test(accepts);
    const acceptsGzip = /(?:^|,)\s*gzip(?:\s*;\s*q=(?!0(?:\.0*)?)[0-9.]+)?(?:\s*,|$)/i.test(accepts);
    if (compressible && !hasRange && !reply.getHeader('content-encoding')) {
      if ((typeof payload === 'string' || Buffer.isBuffer(payload)) && Buffer.byteLength(payload) > 512) {
        const source = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
        if (acceptsBrotli) {
          payload = await brotliCompressAsync(source);
          reply.header('Content-Encoding', 'br');
        } else if (acceptsGzip) {
          payload = await gzipAsync(source);
          reply.header('Content-Encoding', 'gzip');
        }
        if (acceptsBrotli || acceptsGzip) {
          reply.header('Vary', 'Accept-Encoding');
          reply.removeHeader('Content-Length');
        }
      } else if (payload && typeof payload.pipe === 'function') {
        let compressor = null;
        if (acceptsBrotli) {
          compressor = createBrotliCompress();
          reply.header('Content-Encoding', 'br');
        } else if (acceptsGzip) {
          compressor = createGzip();
          reply.header('Content-Encoding', 'gzip');
        }
        if (compressor) {
          reply.header('Vary', 'Accept-Encoding');
          reply.removeHeader('Content-Length');
          payload.once('error', (error) => compressor.destroy(error));
          payload = payload.pipe(compressor);
        }
      }
    }
    if (request.url.startsWith('/api/')) reply.header('Cache-Control', 'no-store');
    return payload;
  });

  registerErrorHandling(app);
  await app.register(authRoutes);
  await app.register(botRoutes);
  await registerStaticFiles(app);
  registerPages(app);

  return app;
}

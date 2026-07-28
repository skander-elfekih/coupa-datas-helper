import { createServer } from 'node:http';
import { loadCoupaConfig, loadWebConfig } from './config.js';
import { verifyCredentials } from './authGate.js';
import { createSession, isValidSession, destroySession } from './session.js';
import { loginPage, homePage, simpleSupplierPage, appPage } from './views.js';
import { coupaRequest } from './coupaApiClient.js';
import { COUPA_MAX_PAGE_SIZE } from './supplierInformation.js';
import { resolveReferenceLabels } from './referenceLookup.js';

const SESSION_COOKIE = 'coupa_helper_session';
const MAX_LIMIT = COUPA_MAX_PAGE_SIZE;

function parseCookies(header = '') {
  const cookies = {};
  header.split(';').forEach((part) => {
    const [key, ...rest] = part.trim().split('=');
    if (!key) return;
    cookies[key] = decodeURIComponent(rest.join('='));
  });
  return cookies;
}

function sendHtml(res, status, html) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

function sessionTokenOf(req) {
  return parseCookies(req.headers.cookie)[SESSION_COOKIE];
}

export function createApp() {
  const coupaConfig = loadCoupaConfig();
  const webConfig = loadWebConfig();

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`);

      if (req.method === 'GET' && url.pathname === '/login') {
        return sendHtml(res, 200, loginPage());
      }

      if (req.method === 'POST' && url.pathname === '/login') {
        const body = await readBody(req);
        const params = new URLSearchParams(body);

        if (verifyCredentials(webConfig, params.get('username'), params.get('password'))) {
          const token = createSession();
          res.writeHead(302, {
            'Set-Cookie': `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=28800`,
            Location: '/',
          });
          return res.end();
        }

        return sendHtml(res, 401, loginPage({ error: 'Identifiants invalides.' }));
      }

      if (req.method === 'POST' && url.pathname === '/logout') {
        destroySession(sessionTokenOf(req));
        res.writeHead(302, {
          'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0`,
          Location: '/login',
        });
        return res.end();
      }

      const authenticated = isValidSession(sessionTokenOf(req));

      if (url.pathname === '/api/supplier-information') {
        if (req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non supportée.' });
        if (!authenticated) return sendJson(res, 401, { error: 'Non authentifié.' });

        const rawUrl = url.searchParams.get('url');
        if (!rawUrl) return sendJson(res, 400, { error: "Paramètre 'url' manquant." });

        let target;
        try {
          target = new URL(rawUrl);
        } catch {
          return sendJson(res, 400, { error: "'url' n'est pas une URL valide." });
        }

        // Only the path + query string are taken from the client. The host
        // is always the configured Coupa instance, and auth is always the
        // server-side OAuth2 client — the browser can reshape the request
        // (extra filters, different limit/offset, even a different /api/*
        // resource) but can never redirect it or use different credentials.
        if (!target.pathname.startsWith('/api/')) {
          return sendJson(res, 400, { error: "Le chemin de l'URL doit commencer par /api/." });
        }

        const limit = Number(target.searchParams.get('limit') ?? COUPA_MAX_PAGE_SIZE);
        const offset = Number(target.searchParams.get('offset') ?? 0);

        if (!Number.isFinite(limit) || limit < 1 || limit > MAX_LIMIT) {
          return sendJson(res, 400, { error: `Taille de page invalide (1 à ${MAX_LIMIT}).` });
        }
        if (!Number.isFinite(offset) || offset < 0) {
          return sendJson(res, 400, { error: 'Offset invalide.' });
        }

        try {
          const data = await coupaRequest(coupaConfig, target.pathname, [...target.searchParams]);
          const isArray = Array.isArray(data);
          const refs = await resolveReferenceLabels(coupaConfig, data);
          return sendJson(res, 200, {
            count: isArray ? data.length : 1,
            records: data,
            offset,
            limit,
            hasMore: isArray && data.length === limit,
            refs,
          });
        } catch (err) {
          console.error(err);
          return sendJson(res, 502, { error: err.message });
        }
      }

      if (req.method === 'GET' && url.pathname === '/') {
        if (!authenticated) {
          res.writeHead(302, { Location: '/login' });
          return res.end();
        }
        return sendHtml(res, 200, homePage());
      }

      if (req.method === 'GET' && url.pathname === '/supplier-information') {
        if (!authenticated) {
          res.writeHead(302, { Location: '/login' });
          return res.end();
        }
        return sendHtml(res, 200, simpleSupplierPage(coupaConfig.instance));
      }

      if (req.method === 'GET' && url.pathname === '/supplier-information/advanced') {
        if (!authenticated) {
          res.writeHead(302, { Location: '/login' });
          return res.end();
        }
        return sendHtml(res, 200, appPage(coupaConfig.instance));
      }

      sendHtml(res, 404, '<h1>404</h1>');
    } catch (err) {
      console.error(err);
      sendHtml(res, 500, '<h1>Erreur serveur</h1>');
    }
  });
}

import { createServer } from 'node:http';
import { loadCoupaConfig, loadWebConfig } from './config.js';
import { verifyCredentials } from './authGate.js';
import { createSession, isValidSession, destroySession } from './session.js';
import { loginPage, appPage } from './views.js';
import {
  fetchSupplierInformationPage,
  describeSupplierInformationFields,
  DEFAULT_FIELDS,
} from './supplierInformation.js';

const SESSION_COOKIE = 'coupa_helper_session';
const MAX_LIMIT = 200; // Coupa's page size cap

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

      if (url.pathname === '/api/supplier-information/schema') {
        if (req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non supportée.' });
        if (!authenticated) return sendJson(res, 401, { error: 'Non authentifié.' });

        try {
          const schema = await describeSupplierInformationFields(coupaConfig);
          return sendJson(res, 200, schema);
        } catch (err) {
          console.error(err);
          return sendJson(res, 502, { error: err.message });
        }
      }

      if (url.pathname === '/api/supplier-information') {
        if (req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non supportée.' });
        if (!authenticated) return sendJson(res, 401, { error: 'Non authentifié.' });

        const from = Number(url.searchParams.get('from') ?? 1);
        const to = Number(url.searchParams.get('to') ?? 1000);
        const limit = Number(url.searchParams.get('limit') ?? 200);
        const offset = Number(url.searchParams.get('offset') ?? 0);
        const rawFields = url.searchParams.get('fields');

        if (!Number.isFinite(from) || !Number.isFinite(to) || from < 1 || to < from) {
          return sendJson(res, 400, { error: 'Plage d\'id invalide.' });
        }
        if (!Number.isFinite(limit) || limit < 1 || limit > MAX_LIMIT) {
          return sendJson(res, 400, { error: `Taille de page invalide (1 à ${MAX_LIMIT}).` });
        }
        if (!Number.isFinite(offset) || offset < 0) {
          return sendJson(res, 400, { error: 'Offset invalide.' });
        }

        let fields = DEFAULT_FIELDS;
        if (rawFields) {
          try {
            fields = JSON.parse(rawFields);
          } catch {
            return sendJson(res, 400, { error: "Paramètre 'fields' invalide : JSON attendu." });
          }
        }

        try {
          const records = await fetchSupplierInformationPage(coupaConfig, {
            fields,
            idGte: from,
            idLte: to,
            offset,
            limit,
          });
          const list = Array.isArray(records) ? records : [];
          return sendJson(res, 200, {
            count: list.length,
            records: list,
            offset,
            limit,
            hasMore: list.length === limit,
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
        return sendHtml(res, 200, appPage());
      }

      sendHtml(res, 404, '<h1>404</h1>');
    } catch (err) {
      console.error(err);
      sendHtml(res, 500, '<h1>Erreur serveur</h1>');
    }
  });
}

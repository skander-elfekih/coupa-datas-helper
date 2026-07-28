// In-memory OAuth2 token cache, keyed by client id so multiple configs
// (e.g. in tests) don't clobber each other.
const tokenCache = new Map();

export async function getAccessToken(config, { forceRefresh = false } = {}) {
  const now = Date.now();
  const cached = tokenCache.get(config.clientId);

  if (!forceRefresh && cached && now < cached.expiresAt) {
    return cached.accessToken;
  }

  const tokenUrl = `https://${config.instance}/oauth2/token`;
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    scope: config.scopes,
  });

  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      `Coupa OAuth2 token request failed (${response.status} ${response.statusText}): ${text}`
    );
  }

  const data = await response.json();
  const expiresInSec = data.expires_in ?? 3600;

  tokenCache.set(config.clientId, {
    accessToken: data.access_token,
    // Refresh 60s before actual expiry to avoid using a stale token mid-request.
    expiresAt: now + Math.max(expiresInSec - 60, 0) * 1000,
  });

  return data.access_token;
}

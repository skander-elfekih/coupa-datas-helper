import { getAccessToken } from './authClient.js';

const MAX_ATTEMPTS = 3;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Generic authenticated GET against the Coupa REST API, with retry on
// auth expiry (401), rate limiting (429) and transient 5xx errors.
export async function coupaRequest(config, path, searchParams) {
  const url = new URL(`https://${config.instance}${path}`);
  for (const [key, value] of searchParams) {
    url.searchParams.append(key, value);
  }

  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const token = await getAccessToken(config, { forceRefresh: attempt > 1 });

    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    };
    if (config.apiKey) {
      headers['X-COUPA-API-KEY'] = config.apiKey;
    }

    const response = await fetch(url, { headers });

    if (response.ok) {
      return response.json();
    }

    const text = await response.text().catch(() => '');
    lastError = new Error(
      `Coupa API request failed (${response.status} ${response.statusText}) for ${url}: ${text}`
    );

    const retryable = response.status === 401 || response.status === 429 || response.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS) {
      throw lastError;
    }

    await sleep((response.status === 429 ? 2000 : 500) * attempt);
  }

  throw lastError;
}

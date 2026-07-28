import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchAllSupplierInformation } from './supplierInformation.js';

const config = {
  instance: 'servier-dev.coupahost.com',
  clientId: 'test-client',
  clientSecret: 'test-secret',
  scopes: 'core.supplier_information.read',
  apiKey: null,
};

function withMockedFetch(handler, run) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  return run().finally(() => {
    globalThis.fetch = original;
  });
}

test('fetchAllSupplierInformation authenticates then pages by id range', async () => {
  const calls = [];

  await withMockedFetch(async (url, options = {}) => {
    const href = url.toString();
    calls.push(href);

    if (href.endsWith('/oauth2/token')) {
      assert.equal(options.method, 'POST');
      return new Response(
        JSON.stringify({ access_token: 'fake-token', expires_in: 3600 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    assert.equal(options.headers.Authorization, 'Bearer fake-token');

    const parsed = new URL(href);
    const idGte = Number(parsed.searchParams.get('id[gt_or_eq]'));

    // Batch 1-3 returns 2 records (fewer than batchSize, so pagination
    // stops without a second offset request); batch 4-4 returns none.
    const body = idGte === 1 ? [{ id: 1 }, { id: 2 }] : [];
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }, async () => {
    const records = await fetchAllSupplierInformation(config, {
      idFrom: 1,
      idTo: 4,
      batchSize: 3,
    });

    assert.deepEqual(records, [{ id: 1 }, { id: 2 }]);
  });

  assert.equal(calls.filter((u) => u.includes('/oauth2/token')).length, 1);
  assert.equal(calls.filter((u) => u.includes('/api/supplier_information')).length, 2);
});

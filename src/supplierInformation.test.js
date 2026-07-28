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
    const offset = Number(parsed.searchParams.get('offset'));

    // Batch 1-3, first page (offset 0) returns 2 records; the follow-up
    // page (offset 2) and batch 4-4 both come back empty, ending pagination.
    const body = idGte === 1 && offset === 0 ? [{ id: 1 }, { id: 2 }] : [];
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
  assert.equal(calls.filter((u) => u.includes('/api/supplier_information')).length, 3);
});

test('fetchAllSupplierInformation keeps paginating when Coupa returns fewer records than the requested limit', async () => {
  // Coupa is documented to cap GETs at 50 regardless of the requested
  // `limit`. Simulate a server that always caps real pages at 3 records
  // even though 7 match and the caller asked for limit=100, to make sure
  // pagination doesn't stop early just because a page came back short.
  const REAL_CAP = 3;
  const TOTAL_MATCHING = 7;

  await withMockedFetch(async (url) => {
    const href = url.toString();
    if (href.endsWith('/oauth2/token')) {
      return new Response(
        JSON.stringify({ access_token: 'fake-token', expires_in: 3600 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const parsed = new URL(href);
    const offset = Number(parsed.searchParams.get('offset'));
    const remaining = Math.max(0, TOTAL_MATCHING - offset);
    const page = Array.from({ length: Math.min(REAL_CAP, remaining) }, (_, i) => ({ id: offset + i + 1 }));

    return new Response(JSON.stringify(page), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }, async () => {
    const records = await fetchAllSupplierInformation({
      instance: 'servier-dev.coupahost.com',
      clientId: 'test-client',
      clientSecret: 'test-secret',
      scopes: 'core.supplier_information.read',
      apiKey: null,
    }, {
      idFrom: 1,
      idTo: 100,
      batchSize: 100,
    });

    assert.equal(records.length, TOTAL_MATCHING);
    assert.deepEqual(records.map((r) => r.id), [1, 2, 3, 4, 5, 6, 7]);
  });
});

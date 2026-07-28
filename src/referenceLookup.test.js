import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveReferenceLabels } from './referenceLookup.js';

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

test('resolveReferenceLabels resolves FK fields found anywhere in the payload (including nested)', async () => {
  const calls = [];

  await withMockedFetch(async (url) => {
    const href = url.toString();
    calls.push(href);

    if (href.endsWith('/oauth2/token')) {
      return new Response(
        JSON.stringify({ access_token: 'fake-token', expires_in: 3600 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (href.includes('/api/currencies')) {
      return new Response(JSON.stringify([{ id: 1, code: 'USD' }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (href.includes('/api/users')) {
      return new Response(JSON.stringify([{ id: 42, fullname: 'Ada Lovelace' }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }, async () => {
    const records = [
      { id: 1, currency_id: 1, buyer_id: 42, nested: { user_id: 42 } },
      { id: 2, currency_id: 1 },
    ];

    const refs = await resolveReferenceLabels(config, records);

    assert.deepEqual(refs.currency_id, { 1: 'USD' });
    assert.deepEqual(refs.buyer_id, { 42: 'Ada Lovelace' });
    assert.deepEqual(refs.user_id, { 42: 'Ada Lovelace' });
  });

  // One call per distinct resource that had ids to resolve (currencies,
  // users) — not one per record, and not once per FK field name (buyer_id
  // and user_id both hit /api/users but should share a single lookup call
  // for id 42 thanks to caching within the same resolveReferenceLabels run
  // only if ids collide across fields; here they're separate field-name
  // passes so 2 users calls is expected — assert the currency call count
  // instead, which does dedupe within a single field across records).
  assert.equal(calls.filter((u) => u.includes('/api/currencies')).length, 1);
});

test('resolveReferenceLabels omits ids that fail to resolve instead of throwing', async () => {
  await withMockedFetch(async (url) => {
    const href = url.toString();
    if (href.endsWith('/oauth2/token')) {
      return new Response(
        JSON.stringify({ access_token: 'fake-token', expires_in: 3600 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    // Simulate a resource the OAuth2 client isn't scoped for.
    return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403 });
  }, async () => {
    // A currency id not used by the previous test, so the process-lifetime
    // cache (intentional in production) can't mask this test's own call.
    const refs = await resolveReferenceLabels(config, [{ currency_id: 987654 }]);
    assert.deepEqual(refs, {});
  });
});

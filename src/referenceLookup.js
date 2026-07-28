import { coupaRequest } from './coupaApiClient.js';

// Maps a field name found in a supplier_information response to the Coupa
// resource + label field used to resolve its numeric id to something
// readable. Each entry verified against that resource's own doc page (see
// docs/coupa-api-notes.md) — fields not listed here (tax_code_id,
// country_of_operation_id, preferred_language_id...) aren't resolved: their
// target resource/label field wasn't confirmed, and this project doesn't
// guess Coupa API shapes (see the OPTIONS-schema mistake in
// docs/coupa-api-notes.md for why that's a hard rule now).
export const FK_FIELDS = {
  commodity_id: { resource: '/api/commodities', labelField: 'name' },
  default_commodity_id: { resource: '/api/commodities', labelField: 'name' },
  currency_id: { resource: '/api/currencies', labelField: 'code' },
  preferred_currency_id: { resource: '/api/currencies', labelField: 'code' },
  buyer_id: { resource: '/api/users', labelField: 'fullname' },
  user_id: { resource: '/api/users', labelField: 'fullname' },
  created_by: { resource: '/api/users', labelField: 'fullname' },
  updated_by: { resource: '/api/users', labelField: 'fullname' },
  payment_term_id: { resource: '/api/payment_terms', labelField: 'code' },
  payment_terms_id: { resource: '/api/payment_terms', labelField: 'code' },
  shipping_term_id: { resource: '/api/shipping_terms', labelField: 'code' },
};

const CHUNK_SIZE = 50; // Coupa's per-GET cap, see docs/coupa-api-notes.md

// Recursively collects every distinct, non-null value found under
// `fieldName` anywhere in `data` (records, and nested sub-objects/arrays
// alike — supplier_information_addresses etc. can carry their own FK ids).
function collectIds(data, fieldName) {
  const ids = new Set();

  function visit(value) {
    if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (value && typeof value === 'object') {
      if (value[fieldName] !== undefined && value[fieldName] !== null) {
        ids.add(value[fieldName]);
      }
      Object.values(value).forEach(visit);
    }
  }

  visit(data);
  return [...ids];
}

// resource path -> Map(id -> label). Persists for the life of the server
// process; reference data like currencies/payment terms changes rarely.
const cache = new Map();

async function resolveResourceLabels(config, resource, labelField, ids) {
  if (!cache.has(resource)) cache.set(resource, new Map());
  const resourceCache = cache.get(resource);

  const missing = ids.filter((id) => !resourceCache.has(id));

  for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
    const batch = missing.slice(i, i + CHUNK_SIZE);
    try {
      const rows = await coupaRequest(config, resource, [
        ['id[in]', batch.join(',')],
        ['fields', JSON.stringify(['id', labelField])],
        ['limit', String(CHUNK_SIZE)],
      ]);
      if (Array.isArray(rows)) {
        rows.forEach((row) => resourceCache.set(row.id, row[labelField]));
      }
    } catch {
      // Best-effort: e.g. the OAuth2 client may lack scope for this
      // resource. Leave those ids unresolved rather than failing the
      // whole request.
    }
  }

  return resourceCache;
}

// Scans `data` for every known FK field and returns
// { [fieldName]: { [id]: label } } for whatever could be resolved.
export async function resolveReferenceLabels(config, data) {
  const refs = {};

  for (const [fieldName, { resource, labelField }] of Object.entries(FK_FIELDS)) {
    const ids = collectIds(data, fieldName);
    if (ids.length === 0) continue;

    const resourceCache = await resolveResourceLabels(config, resource, labelField, ids);

    const labels = {};
    ids.forEach((id) => {
      if (resourceCache.has(id)) labels[id] = resourceCache.get(id);
    });
    if (Object.keys(labels).length > 0) refs[fieldName] = labels;
  }

  return refs;
}

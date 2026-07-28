import { coupaRequest } from './coupaApiClient.js';

export const DEFAULT_FIELDS = ['id', { supplier_information_addresses: ['id', 'kind'] }];

// Coupa caps every GET at 50 records per call regardless of what's asked
// for: https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/get-started-with-the-api/querying-options
// ("We allow up to 50 records per API GET").
export const COUPA_MAX_PAGE_SIZE = 50;

function buildSearchParams({ fields, idGte, idLte, offset, limit }) {
  const params = [['fields', JSON.stringify(fields)]];
  if (idGte !== undefined) params.push(['id[gt_or_eq]', String(idGte)]);
  if (idLte !== undefined) params.push(['id[lt_or_eq]', String(idLte)]);
  if (offset !== undefined) params.push(['offset', String(offset)]);
  if (limit !== undefined) params.push(['limit', String(limit)]);
  return params;
}

export async function fetchSupplierInformationPage(
  config,
  { fields = DEFAULT_FIELDS, idGte, idLte, offset = 0, limit = COUPA_MAX_PAGE_SIZE } = {}
) {
  const params = buildSearchParams({ fields, idGte, idLte, offset, limit });
  return coupaRequest(config, '/api/supplier_information', params);
}

// Fetches every supplier_information record with id in [idFrom, idTo].
// Splits the range into batchSize-wide id chunks and, within each chunk,
// pages with offset/limit until a page comes back short of what was
// requested — that's the real signal there's no more data, since we can't
// assume Coupa honors the requested `limit` (it's documented to cap GETs at
// 50 regardless).
export async function fetchAllSupplierInformation(
  config,
  { fields = DEFAULT_FIELDS, idFrom, idTo, batchSize = COUPA_MAX_PAGE_SIZE, onBatch } = {}
) {
  const results = [];

  for (let batchStart = idFrom; batchStart <= idTo; batchStart += batchSize) {
    const batchEnd = Math.min(batchStart + batchSize - 1, idTo);
    let offset = 0;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      const page = await fetchSupplierInformationPage(config, {
        fields,
        idGte: batchStart,
        idLte: batchEnd,
        offset,
        limit: batchSize,
      });

      if (!Array.isArray(page) || page.length === 0) break;

      results.push(...page);
      if (onBatch) onBatch(page, { batchStart, batchEnd, offset });

      offset += page.length;
    }
  }

  return results;
}

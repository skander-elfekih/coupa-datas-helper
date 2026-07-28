import { coupaRequest, coupaDescribe } from './coupaApiClient.js';

export const DEFAULT_FIELDS = ['id', { supplier_information_addresses: ['id', 'kind'] }];

export function describeSupplierInformationFields(config) {
  return coupaDescribe(config, '/api/supplier_information');
}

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
  { fields = DEFAULT_FIELDS, idGte, idLte, offset = 0, limit = 200 } = {}
) {
  const params = buildSearchParams({ fields, idGte, idLte, offset, limit });
  return coupaRequest(config, '/api/supplier_information', params);
}

// Fetches every supplier_information record with id in [idFrom, idTo].
// Splits the range into batchSize-wide id chunks (matching Coupa's page size
// cap) and, within each chunk, pages with offset/limit as a safety net in
// case a single id range still yields more than batchSize records.
export async function fetchAllSupplierInformation(
  config,
  { fields = DEFAULT_FIELDS, idFrom, idTo, batchSize = 200, onBatch } = {}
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

      if (page.length < batchSize) break;
      offset += batchSize;
    }
  }

  return results;
}

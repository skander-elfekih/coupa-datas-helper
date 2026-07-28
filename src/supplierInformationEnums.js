// Value → human label maps for supplier_information fields that store an
// opaque code rather than an already-human string. Most enum-like fields on
// this resource (organization_type, pay_group, tax_classification...) store
// the human label directly as the value — nothing to decode there. Only the
// ones below need translation.

// Diversity Marker Codes, transcribed from the same Coupa doc page as
// src/supplierInformationFields.js (table below the element list):
// https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/resources/reference-data-resources/supplier-information-api-supplier_information
export const DIVERSITY_MARKER_CODES = {
  ABILITYONE: 'Ability One Program',
  ACDBE: 'Airport Concession Disadvantaged Business Enterprise',
  AMS: 'Aboriginal and Minority Supplier',
  ANC: 'Alaskan Native Corporation',
  BOB: 'Black-owned business',
  DBE: 'Disadvantaged Business Enterprise',
  DOB: 'Disability Owned Businesses',
  DVBE: 'Disabled Veteran Business Enterprise',
  EDWOSB: 'Economically Disadvantaged Women-Owned Small Business',
  EMB: 'Ethnic minority businesses (EMBs)',
  HBCU: 'Historically Black College or University / Minority Institution',
  HUBZone: 'Historically Underutilized Business Zone',
  IOB: 'Indigenous-owned business',
  LGBTBE: 'Lesbian, Gay, Bisexual, Transgender Business Enterprise',
  LSA: 'Labor Surplus Area',
  MBE: 'Minority-Owned Business Enterprise',
  MGOB: 'Minority group owned business',
  NAO: 'Native American owned',
  NPO: 'Non-profit Organization',
  SBA8A: 'SBA-8(A)',
  SBE: 'Small Business Enterprise',
  SDB: 'Small Disadvantaged Business',
  SDVBE: 'Service Disabled Veteran Owned Business Enterprise',
  SDVOSB: 'Service Disabled Veteran Owned Small Business',
  VOB: 'Veteran Owned Business',
  VVO: 'Vietnam Veteran Owned',
  WBE: 'Woman-Owned Business Enterprise',
  WOSB: 'Woman-Owned Small Business',
};

// Standard Incoterms 2020 rules. Not Coupa-specific (public domain trade
// terminology) — the docs page only listed the bare codes as inco_terms'
// allowable values, these expansions are the well-established public
// meaning of each code, not something transcribed from Coupa's docs.
export const INCOTERMS = {
  EXW: 'Ex Works',
  FCA: 'Free Carrier',
  CPT: 'Carriage Paid To',
  CIP: 'Carriage and Insurance Paid To',
  DAT: 'Delivered At Terminal',
  DAP: 'Delivered At Place',
  DDP: 'Delivered Duty Paid',
  FAS: 'Free Alongside Ship',
  FOB: 'Free On Board',
  CFR: 'Cost and Freight',
  CIF: 'Cost, Insurance and Freight',
  DPU: 'Delivered at Place Unloaded',
};

// supplier_region's allowable values, confirmed on the supplier_information
// doc page: AMER, EMEA, APAC, Japan.
export const SUPPLIER_REGIONS = {
  AMER: 'Amériques',
  EMEA: 'Europe, Moyen-Orient, Afrique',
  APAC: 'Asie-Pacifique',
  Japan: 'Japon',
};

// organization_type's allowable values, confirmed on the same doc page.
export const ORGANIZATION_TYPES = {
  Corporation: 'Société',
  'Foreign Corporation': 'Société étrangère',
  Individual: 'Particulier',
  'Foreign Individual': 'Particulier étranger',
  Partnership: 'Partenariat',
  'Foreign Partnership': 'Partenariat étranger',
};

// Keyed by supplier_information field name, for a generic
// "field name -> code -> label" lookup client-side.
export const FIELD_ENUMS = {
  diversities: DIVERSITY_MARKER_CODES,
  inco_terms: INCOTERMS,
  supplier_region: SUPPLIER_REGIONS,
  organization_type: ORGANIZATION_TYPES,
};

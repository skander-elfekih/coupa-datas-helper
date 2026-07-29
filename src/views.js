import { DEFAULT_FIELDS, COUPA_MAX_PAGE_SIZE } from './supplierInformation.js';
import { SUPPLIER_INFORMATION_FIELDS, FIELD_DESCRIPTIONS } from './supplierInformationFields.js';
import { FIELD_ENUMS, SUPPLIER_REGIONS, ORGANIZATION_TYPES } from './supplierInformationEnums.js';

// Curated field set for the non-technical search page — common, meaningful
// supplier attributes. buyer_id gets resolved to a name automatically (see
// src/referenceLookup.js), which is exactly the kind of thing a
// non-technical user needs (a name, not an internal id).
const SIMPLE_DEFAULT_FIELDS = [
  'id',
  'name',
  'supplier_number',
  'status',
  'supplier_region',
  'organization_type',
  'website',
  'industry',
  'buyer_id',
];

// French labels for just this curated set — worth the manual translation
// for the primary non-technical screen. The advanced/expert page keeps
// Coupa's own (English) field descriptions instead, see FIELD_DESCRIPTIONS.
const SIMPLE_FIELD_LABELS_FR = {
  id: 'Identifiant',
  name: 'Nom',
  supplier_number: 'Numéro fournisseur',
  status: 'Statut',
  supplier_region: 'Région',
  organization_type: "Type d'organisation",
  website: 'Site web',
  industry: "Secteur d'activité",
  buyer_id: 'Acheteur',
};

const FILTER_OPERATORS = [
  { value: '', label: 'égal à' },
  { value: 'not_eq', label: 'différent de' },
  { value: 'contains', label: 'contient' },
  { value: 'starts_with', label: 'commence par' },
  { value: 'ends_with', label: 'finit par' },
  { value: 'gt', label: 'supérieur à' },
  { value: 'gt_or_eq', label: 'supérieur ou égal à' },
  { value: 'lt', label: 'inférieur à' },
  { value: 'lt_or_eq', label: 'inférieur ou égal à' },
  { value: 'blank', label: 'vide (valeur : true ou false)' },
  { value: 'in', label: 'dans la liste (valeurs séparées par des virgules)' },
  { value: 'not_in', label: 'hors de la liste (valeurs séparées par des virgules)' },
];

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

// Small generic line-icon set (no icon font/CDN — stays zero-dependency and
// CSP-safe). Inline SVG, stroke=currentColor so icons inherit button color
// and adapt to the current theme automatically.
const ICON_PATHS = {
  search: '<circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>',
  chevronLeft: '<polyline points="15 18 9 12 15 6"></polyline>',
  chevronRight: '<polyline points="9 18 15 12 9 6"></polyline>',
  chevronUp: '<polyline points="18 15 12 9 6 15"></polyline>',
  chevronDown: '<polyline points="6 9 12 15 18 9"></polyline>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>',
  x: '<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>',
  refresh:
    '<polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline>' +
    '<path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>',
  externalLink:
    '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>' +
    '<polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line>',
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline>',
  logOut:
    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>' +
    '<polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line>',
  sun:
    '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line>' +
    '<line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>' +
    '<line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line>' +
    '<line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>' +
    '<line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>',
  database:
    '<ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>' +
    '<path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>',
};

function icon(name) {
  const inner = ICON_PATHS[name];
  if (!inner) return '';
  return `<svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

// Shared client-side snippets, embedded verbatim in every page's <head>/
// <script>. Built once here (Node-side) so icon markup is escaped safely
// via JSON.stringify instead of hand-escaping quotes inside a JS string.
const THEME_INIT_SCRIPT =
  "(function(){try{var t=localStorage.getItem('chd-theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();";

const THEME_TOGGLE_SCRIPT = `
(function () {
  var toggle = document.getElementById('themeToggle');
  if (!toggle) return;
  var ICON_SUN = ${JSON.stringify(icon('sun'))};
  var ICON_MOON = ${JSON.stringify(icon('moon'))};
  function currentTheme() {
    var attr = document.documentElement.getAttribute('data-theme');
    if (attr) return attr;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function paint() {
    toggle.innerHTML = currentTheme() === 'dark' ? ICON_SUN : ICON_MOON;
  }
  toggle.addEventListener('click', function () {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('chd-theme', next); } catch (e) {}
    paint();
  });
  paint();
})();
`;

// Sort comparator shared by the two data grids (simple + advanced pages).
const SORT_HELPERS_SCRIPT = `
function compareValues(a, b) {
  if (a === null || a === undefined) return (b === null || b === undefined) ? 0 : -1;
  if (b === null || b === undefined) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const as = String(a), bs = String(b);
  return as < bs ? -1 : as > bs ? 1 : 0;
}
`;

const baseStyles = `
  :root {
    color-scheme: light dark;
    --bg: #f4f5f7;
    --surface: #ffffff;
    --surface-alt: #f0f1f4;
    --border: #e1e3e8;
    --text: #1a1d23;
    --text-muted: #6b7280;
    --accent: #2563eb;
    --accent-hover: #1d4ed8;
    --accent-tint: #eaf0fe;
    --danger: #dc2626;
    --radius: 10px;
    --radius-sm: 7px;
    --shadow: 0 1px 2px rgba(16, 24, 40, 0.04), 0 1px 6px rgba(16, 24, 40, 0.06);
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0e1015;
      --surface: #161920;
      --surface-alt: #1d212b;
      --border: #2a2f3a;
      --text: #e7e9ee;
      --text-muted: #8b93a3;
      --accent: #5b8dfd;
      --accent-hover: #7ea3fd;
      --accent-tint: #1b2740;
      --danger: #f87171;
      --shadow: 0 1px 2px rgba(0, 0, 0, 0.3), 0 4px 14px rgba(0, 0, 0, 0.35);
    }
  }

  /* Explicit overrides (set by the theme toggle, see THEME_TOGGLE_SCRIPT).
     Higher specificity than the media-query block above, so they win
     regardless of OS preference in either direction. */
  :root[data-theme="dark"] {
    color-scheme: dark;
    --bg: #0e1015;
    --surface: #161920;
    --surface-alt: #1d212b;
    --border: #2a2f3a;
    --text: #e7e9ee;
    --text-muted: #8b93a3;
    --accent: #5b8dfd;
    --accent-hover: #7ea3fd;
    --accent-tint: #1b2740;
    --danger: #f87171;
    --shadow: 0 1px 2px rgba(0, 0, 0, 0.3), 0 4px 14px rgba(0, 0, 0, 0.35);
  }
  :root[data-theme="light"] {
    color-scheme: light;
    --bg: #f4f5f7;
    --surface: #ffffff;
    --surface-alt: #f0f1f4;
    --border: #e1e3e8;
    --text: #1a1d23;
    --text-muted: #6b7280;
    --accent: #2563eb;
    --accent-hover: #1d4ed8;
    --accent-tint: #eaf0fe;
    --danger: #dc2626;
    --shadow: 0 1px 2px rgba(16, 24, 40, 0.04), 0 1px 6px rgba(16, 24, 40, 0.06);
  }

  * { box-sizing: border-box; }

  body {
    font-family: -apple-system, "Segoe UI", system-ui, sans-serif;
    background: var(--bg);
    color: var(--text);
    margin: 0;
    padding: 0 1.25rem 3rem;
    line-height: 1.45;
  }

  h1, h2, h3 { font-weight: 600; letter-spacing: -0.01em; }
  h1 { font-size: 1.15rem; margin: 0; }
  h2 { font-size: 0.95rem; margin: 0 0 1rem; color: var(--text); }
  .muted { color: var(--text-muted); font-weight: 400; }

  a { color: var(--accent); }

  label { display: block; margin-bottom: 0.9rem; font-size: 0.85rem; color: var(--text-muted); }
  label > span.field-title { display: block; margin-bottom: 0.3rem; color: var(--text); font-weight: 500; }

  input, textarea, select {
    display: block;
    width: 100%;
    padding: 0.55rem 0.7rem;
    margin-top: 0.3rem;
    box-sizing: border-box;
    font-family: inherit;
    font-size: 0.9rem;
    color: var(--text);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  input:focus, textarea:focus, select:focus {
    outline: none;
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-tint);
  }
  textarea { font-family: ui-monospace, "SF Mono", Consolas, monospace; font-size: 0.82rem; resize: vertical; }

  button {
    font-family: inherit;
    font-size: 0.87rem;
    font-weight: 500;
    padding: 0.55rem 1rem;
    border-radius: var(--radius-sm);
    border: 1px solid transparent;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
  }
  button:disabled { opacity: 0.45; cursor: not-allowed; }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

  .icon { flex-shrink: 0; }

  .btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }

  .btn-ghost { background: var(--surface); border-color: var(--border); color: var(--text); }
  .btn-ghost:hover:not(:disabled) { background: var(--surface-alt); }

  .btn-sm { padding: 0.35rem 0.7rem; font-size: 0.8rem; }

  .icon-btn {
    padding: 0;
    width: 2.15rem;
    height: 2.15rem;
    justify-content: center;
    border-radius: 999px;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text-muted);
  }
  .icon-btn:hover:not(:disabled) { background: var(--surface-alt); color: var(--text); }

  .topbar-actions { display: flex; align-items: center; gap: 0.5rem; }

  .error-text { color: var(--danger); font-size: 0.85rem; }

  /* --- layout --- */
  body.narrow { display: flex; align-items: center; justify-content: center; min-height: 100vh; }
  .auth-card {
    width: 100%;
    max-width: 380px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    padding: 2rem;
  }
  .auth-card h1 { font-size: 1.3rem; margin-bottom: 1.5rem; }

  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.1rem 0;
    margin-bottom: 1.5rem;
    border-bottom: 1px solid var(--border);
  }

  .content { max-width: 1160px; margin: 0 auto; display: flex; flex-direction: column; gap: 1.25rem; }

  .panel {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    padding: 1.5rem;
  }

  .toolbar { display: flex; gap: 1rem; align-items: end; flex-wrap: wrap; margin-bottom: 1rem; }
  .toolbar label { margin-bottom: 0; }
  .toolbar input { width: 8rem; }

  .actions { display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; margin-top: 0.25rem; }
  .actions-tight { margin-bottom: 1rem; }

  pre {
    background: var(--surface-alt);
    color: var(--text);
    padding: 0.9rem 1rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    overflow: auto;
    max-height: 50vh;
    font-size: 0.8rem;
    margin: 0;
  }

  /* --- data panel: toolbar + grid + footer as one bordered unit --- */
  .data-panel {
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    overflow: hidden;
    box-shadow: var(--shadow);
  }
  .grid-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.55rem 0.85rem;
    background: var(--surface-alt);
    border-bottom: 1px solid var(--border);
    font-size: 0.82rem;
  }
  .grid-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.5rem 0.85rem;
    background: var(--surface-alt);
    border-top: 1px solid var(--border);
    font-size: 0.82rem;
  }
  #status { font-size: 0.85rem; color: var(--text-muted); margin: 0; min-height: 1.1rem; }

  details { margin-top: 0.5rem; }
  details + details { margin-top: 1rem; }
  summary {
    cursor: pointer;
    font-size: 0.85rem;
    color: var(--text-muted);
    padding: 0.3rem 0;
    user-select: none;
  }
  summary:hover { color: var(--text); }
  details[open] summary { color: var(--text); margin-bottom: 0.5rem; }

  hr.sep-line { border: none; border-top: 1px solid var(--border); margin: 1.25rem 0; }

  /* --- breadcrumb --- */
  #breadcrumb { font-size: 0.82rem; margin-bottom: 0.6rem; min-height: 1.4rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.15rem; }
  #breadcrumb button.crumb {
    background: none;
    border: none;
    padding: 0.15rem 0.4rem;
    margin: 0;
    color: var(--accent);
    cursor: pointer;
    border-radius: 5px;
    font-size: inherit;
    font-weight: 500;
  }
  #breadcrumb button.crumb:hover { background: var(--accent-tint); }
  #breadcrumb button.crumb:last-child { color: var(--text); font-weight: 600; cursor: default; background: none; }
  #breadcrumb .sep { color: var(--text-muted); opacity: 0.6; font-size: 0.8rem; }

  /* --- grid --- */
  #grid { overflow: auto; max-height: 55vh; background: var(--surface); }
  #grid table { border-collapse: collapse; width: 100%; font-size: 0.83rem; }
  #grid th, #grid td {
    border-bottom: 1px solid var(--border);
    padding: 0.55rem 0.75rem;
    text-align: left;
    max-width: 24rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  #grid th {
    position: sticky;
    top: 0;
    background: var(--surface-alt);
    color: var(--text-muted);
    font-weight: 600;
    text-transform: uppercase;
    font-size: 0.72rem;
    letter-spacing: 0.04em;
    z-index: 1;
    box-shadow: inset 0 -1px 0 var(--border);
  }
  #grid th.sortable { cursor: pointer; user-select: none; }
  #grid th.sortable:hover { color: var(--text); }
  #grid th .sort-icon { display: inline-flex; vertical-align: -3px; margin-left: 0.2rem; opacity: 0.8; }
  #grid tbody tr:nth-child(even) { background: color-mix(in srgb, var(--surface-alt) 45%, transparent); }
  #grid tbody tr:hover { background: var(--accent-tint); }
  #grid button.drill {
    background: var(--accent-tint);
    border: none;
    padding: 0.2rem 0.55rem;
    color: var(--accent);
    cursor: pointer;
    font-size: 0.78rem;
    font-weight: 500;
    border-radius: 999px;
    white-space: nowrap;
  }
  #grid button.drill:hover { background: var(--accent); color: #fff; }
  #grid p.empty { padding: 1.25rem; color: var(--text-muted); margin: 0; font-size: 0.85rem; }

  /* --- field reference --- */
  .field-ref { max-height: 260px; overflow: auto; border: 1px solid var(--border); border-radius: var(--radius-sm); margin-bottom: 0.5rem; }
  .field-ref table { border-collapse: collapse; width: 100%; font-size: 0.8rem; }
  .field-ref th, .field-ref td { padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--border); text-align: left; }
  .field-ref thead th { position: sticky; top: 0; background: var(--surface-alt); color: var(--text-muted); }
  .field-ref button.field-add {
    background: var(--accent-tint);
    border: none;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    color: var(--accent);
    cursor: pointer;
    font-size: 0.78rem;
    font-family: ui-monospace, "SF Mono", Consolas, monospace;
    white-space: nowrap;
  }
  .field-ref button.field-add:hover { background: var(--accent); color: #fff; }
  .field-ref-hint { font-size: 0.8rem; color: var(--text-muted); margin: 0 0 0.5rem; }

  /* --- filter builder --- */
  .filters-block { margin-bottom: 1rem; }
  .filter-row { display: flex; gap: 0.5rem; align-items: center; margin-bottom: 0.5rem; }
  .filter-row select, .filter-row input { width: auto; margin-top: 0; }
  .filter-row .filter-field { flex: 1.2; }
  .filter-row .filter-op { flex: 1.6; }
  .filter-row .filter-value { flex: 1; }
  .filter-remove {
    background: none;
    border: none;
    color: var(--danger);
    cursor: pointer;
    font-size: 1.1rem;
    line-height: 1;
    padding: 0.3rem 0.5rem;
  }

  /* --- home menu --- */
  .menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 1rem; }
  .menu-card {
    display: block;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 1.1rem;
    text-decoration: none;
    color: var(--text);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  .menu-card:hover { border-color: var(--accent); box-shadow: var(--shadow); }
  .menu-card-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 999px;
    background: var(--accent-tint);
    color: var(--accent);
    margin-bottom: 0.6rem;
  }
  .menu-card h3 { margin: 0 0 0.35rem; font-size: 1rem; }
  .menu-card p { margin: 0; font-size: 0.82rem; color: var(--text-muted); }
  .back-link {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.85rem;
    color: var(--text-muted);
    text-decoration: none;
    margin-right: 0.9rem;
  }
  .back-link:hover { color: var(--accent); }
`;

export function loginPage({ error } = {}) {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Coupa Data Helper — Connexion</title>
<style>${baseStyles}</style>
<script>${THEME_INIT_SCRIPT}</script>
</head>
<body class="narrow">
  <main class="auth-card" style="position: relative;">
    <button id="themeToggle" class="icon-btn" type="button" title="Changer de thème" aria-label="Changer de thème" style="position: absolute; top: 1.2rem; right: 1.2rem;"></button>
    <h1>Coupa Data Helper</h1>
    ${error ? `<p class="error-text">${escapeHtml(error)}</p>` : ''}
    <form method="POST" action="/login">
      <label><span class="field-title">Utilisateur</span>
        <input type="text" name="username" autocomplete="username" required autofocus>
      </label>
      <label><span class="field-title">Mot de passe</span>
        <input type="password" name="password" autocomplete="current-password" required>
      </label>
      <button class="btn-primary" type="submit" style="width: 100%;">Se connecter</button>
    </form>
  </main>
  <script>${THEME_TOGGLE_SCRIPT}</script>
</body>
</html>`;
}

export function homePage() {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Coupa Data Helper</title>
<style>${baseStyles}</style>
<script>${THEME_INIT_SCRIPT}</script>
</head>
<body>
  <header class="topbar">
    <div class="content" style="padding: 0; margin: 0; max-width: none;">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <h1>Coupa Data Helper</h1>
        <div class="topbar-actions">
          <button id="themeToggle" class="icon-btn" type="button" title="Changer de thème" aria-label="Changer de thème"></button>
          <form method="POST" action="/logout"><button class="btn-ghost btn-sm" type="submit">${icon('logOut')} Se déconnecter</button></form>
        </div>
      </div>
    </div>
  </header>

  <main class="content">
    <section class="panel">
      <h2>Ressources</h2>
      <div class="menu-grid">
        <a class="menu-card" href="/supplier-information">
          <span class="menu-card-icon">${icon('database')}</span>
          <h3>Supplier Information</h3>
          <p>/api/supplier_information — fournisseurs, adresses, contacts...</p>
        </a>
      </div>
    </section>
  </main>
  <script>${THEME_TOGGLE_SCRIPT}</script>
</body>
</html>`;
}

// Non-technical search screen: plain-language filters, curated columns,
// no JSON/URL/operators in sight. This is what "/supplier-information"
// serves; the JSON/URL/filter-builder tool lives at
// "/supplier-information/advanced" for power users.
export function simpleSupplierPage(coupaInstance) {
  const instanceJson = JSON.stringify(coupaInstance).replace(/</g, '\\u003c');
  const fieldLabelsJson = JSON.stringify(SIMPLE_FIELD_LABELS_FR);
  const fieldEnumsJson = JSON.stringify(FIELD_ENUMS);
  const defaultFieldsJson = JSON.stringify(SIMPLE_DEFAULT_FIELDS);

  const regionOptions = Object.entries(SUPPLIER_REGIONS)
    .map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`)
    .join('');
  const orgTypeOptions = Object.entries(ORGANIZATION_TYPES)
    .map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`)
    .join('');

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Coupa Data Helper — Fournisseurs</title>
<style>${baseStyles}</style>
<script>${THEME_INIT_SCRIPT}</script>
</head>
<body>
  <header class="topbar">
    <div class="content" style="padding: 0; margin: 0; max-width: none;">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <h1><a href="/" class="back-link">${icon('home')} Accueil</a>Rechercher un fournisseur</h1>
        <div class="topbar-actions">
          <button id="themeToggle" class="icon-btn" type="button" title="Changer de thème" aria-label="Changer de thème"></button>
          <form method="POST" action="/logout"><button class="btn-ghost btn-sm" type="submit">${icon('logOut')} Se déconnecter</button></form>
        </div>
      </div>
    </div>
  </header>

  <main class="content">
    <section class="panel">
      <div class="toolbar">
        <label><span class="field-title">Nom</span><input type="text" id="qName" placeholder="ex. Acme"></label>
        <label><span class="field-title">Numéro fournisseur</span><input type="text" id="qNumber" placeholder="ex. SUP-0001"></label>
        <label><span class="field-title">Région</span>
          <select id="qRegion"><option value="">Toutes</option>${regionOptions}</select>
        </label>
        <label><span class="field-title">Type d'organisation</span>
          <select id="qOrgType"><option value="">Tous</option>${orgTypeOptions}</select>
        </label>
      </div>

      <div class="actions">
        <button id="searchBtn" class="btn-primary" type="button">${icon('search')} Rechercher</button>
      </div>

      <div class="data-panel">
        <div class="grid-toolbar">
          <span id="status"></span>
          <button id="refreshBtn" class="icon-btn" type="button" title="Rafraîchir" aria-label="Rafraîchir">${icon('refresh')}</button>
        </div>
        <div id="grid"></div>
        <div class="grid-footer">
          <button id="prevBtn" class="btn-ghost btn-sm" type="button" disabled>${icon('chevronLeft')} Précédent</button>
          <span id="pageInfo" class="muted"></span>
          <button id="nextBtn" class="btn-ghost btn-sm" type="button" disabled>Suivant ${icon('chevronRight')}</button>
        </div>
      </div>

      <p class="field-ref-hint" style="margin-top: 1rem;">
        Besoin de plus de contrôle (autres champs, filtres avancés) ?
        <a href="/supplier-information/advanced">${icon('externalLink')} Mode avancé</a>
      </p>
    </section>
  </main>

  <script>
    const COUPA_INSTANCE = ${instanceJson};
    const PAGE_SIZE = ${COUPA_MAX_PAGE_SIZE};
    const DEFAULT_FIELDS = ${defaultFieldsJson};
    const FIELD_LABELS = ${fieldLabelsJson};
    const FIELD_ENUMS = ${fieldEnumsJson};

    ${SORT_HELPERS_SCRIPT}

    const status = document.getElementById('status');
    const pageInfo = document.getElementById('pageInfo');
    const gridEl = document.getElementById('grid');
    const searchBtn = document.getElementById('searchBtn');
    const refreshBtn = document.getElementById('refreshBtn');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const qName = document.getElementById('qName');
    const qNumber = document.getElementById('qNumber');
    const qRegion = document.getElementById('qRegion');
    const qOrgType = document.getElementById('qOrgType');

    let currentOffset = 0;
    let currentHasMore = false;
    let currentRefs = {};

    function isPlainObject(v) {
      return v !== null && typeof v === 'object' && !Array.isArray(v);
    }

    function columnLabel(key) {
      return FIELD_LABELS[key] || key;
    }

    const ISO_DATE_RE = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}/;

    function formatPrimitive(value, key) {
      if (value === null || value === undefined) return '';
      if (typeof value === 'boolean') return value ? 'Oui' : 'Non';

      if (key && currentRefs[key] && Object.prototype.hasOwnProperty.call(currentRefs[key], value)) {
        return currentRefs[key][value] + ' (' + value + ')';
      }
      if (key && FIELD_ENUMS[key] && Object.prototype.hasOwnProperty.call(FIELD_ENUMS[key], value)) {
        return FIELD_ENUMS[key][value] + ' (' + value + ')';
      }
      if (typeof value === 'string' && ISO_DATE_RE.test(value)) {
        const d = new Date(value);
        if (!Number.isNaN(d.getTime())) return d.toLocaleString('fr-FR');
      }

      return String(value);
    }

    let currentRecords = [];
    let sortState = { col: null, dir: 1 };
    const ICON_SORT_UP = ${JSON.stringify(icon('chevronUp'))};
    const ICON_SORT_DOWN = ${JSON.stringify(icon('chevronDown'))};

    function renderTable() {
      const records = currentRecords;
      gridEl.innerHTML = '';

      if (!Array.isArray(records) || records.length === 0) {
        const p = document.createElement('p');
        p.className = 'empty';
        p.textContent = 'Aucun fournisseur trouvé.';
        gridEl.appendChild(p);
        return;
      }

      const columns = [];
      records.forEach((r) => {
        if (isPlainObject(r)) {
          Object.keys(r).forEach((k) => { if (!columns.includes(k)) columns.push(k); });
        }
      });

      const table = document.createElement('table');
      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      columns.forEach((col) => {
        const th = document.createElement('th');
        th.className = 'sortable';
        th.title = col;
        const label = document.createElement('span');
        label.textContent = columnLabel(col);
        th.appendChild(label);
        if (sortState.col === col) {
          const span = document.createElement('span');
          span.className = 'sort-icon';
          span.innerHTML = sortState.dir === 1 ? ICON_SORT_UP : ICON_SORT_DOWN;
          th.appendChild(span);
        }
        th.addEventListener('click', () => {
          sortState = sortState.col === col ? { col, dir: sortState.dir * -1 } : { col, dir: 1 };
          currentRecords.sort((a, b) => {
            const av = isPlainObject(a) ? a[col] : undefined;
            const bv = isPlainObject(b) ? b[col] : undefined;
            return compareValues(av, bv) * sortState.dir;
          });
          renderTable();
        });
        headRow.appendChild(th);
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      records.forEach((record) => {
        const tr = document.createElement('tr');
        columns.forEach((col) => {
          const td = document.createElement('td');
          const value = isPlainObject(record) ? record[col] : undefined;
          const text = isPlainObject(value) || Array.isArray(value) ? '(objet)' : formatPrimitive(value, col);
          td.textContent = text;
          td.title = text;
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      gridEl.appendChild(table);
    }

    function buildUrl(offset) {
      const u = new URL('https://' + COUPA_INSTANCE + '/api/supplier_information');
      u.searchParams.set('fields', JSON.stringify(DEFAULT_FIELDS));

      const name = qName.value.trim();
      const number = qNumber.value.trim();
      const region = qRegion.value;
      const orgType = qOrgType.value;

      if (name) u.searchParams.set('name[contains]', name);
      if (number) u.searchParams.set('supplier_number[contains]', number);
      if (region) u.searchParams.set('supplier_region', region);
      if (orgType) u.searchParams.set('organization_type', orgType);

      u.searchParams.set('offset', String(offset));
      u.searchParams.set('limit', String(PAGE_SIZE));
      return u.toString();
    }

    async function search(offset) {
      searchBtn.disabled = true;
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      status.textContent = 'Recherche en cours...';
      pageInfo.textContent = '';
      gridEl.innerHTML = '';

      try {
        const url = buildUrl(offset);
        const res = await fetch('/api/supplier-information?url=' + encodeURIComponent(url));
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || ('Erreur HTTP ' + res.status));
        }

        currentOffset = data.offset;
        currentHasMore = data.hasMore;
        currentRefs = data.refs || {};
        currentRecords = Array.isArray(data.records) ? data.records : [];
        sortState = { col: null, dir: 1 };

        status.textContent = data.count + ' fournisseur(s) trouvé(s)';
        pageInfo.textContent = data.count > 0 ? (data.offset + 1) + '–' + (data.offset + data.count) : '';
        renderTable();
      } catch (err) {
        status.textContent = '';
        const p = document.createElement('p');
        p.className = 'empty';
        p.textContent = 'Erreur : ' + err.message;
        gridEl.appendChild(p);
      } finally {
        searchBtn.disabled = false;
        prevBtn.disabled = currentOffset <= 0;
        nextBtn.disabled = !currentHasMore;
      }
    }

    searchBtn.addEventListener('click', () => search(0));
    refreshBtn.addEventListener('click', () => search(currentOffset));
    prevBtn.addEventListener('click', () => search(Math.max(0, currentOffset - PAGE_SIZE)));
    nextBtn.addEventListener('click', () => search(currentOffset + PAGE_SIZE));
    [qName, qNumber].forEach((el) => {
      el.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') search(0);
      });
    });

    search(0);
  </script>
  <script>${THEME_TOGGLE_SCRIPT}</script>
</body>
</html>`;
}

export function appPage(coupaInstance) {
  // Safe to embed: JSON.stringify of a plain hostname, guarded against a
  // (very unlikely) "</script" sequence closing the tag early.
  const instanceJson = JSON.stringify(coupaInstance).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Coupa Data Helper</title>
<style>${baseStyles}</style>
<script>${THEME_INIT_SCRIPT}</script>
</head>
<body>
  <header class="topbar">
    <div class="content" style="padding: 0; margin: 0; max-width: none;">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <h1>
          <a href="/" class="back-link">${icon('home')} Accueil</a>
          <a href="/supplier-information" class="back-link">${icon('chevronLeft')} Recherche simple</a>
          supplier_information <span class="muted">— mode avancé</span>
        </h1>
        <div class="topbar-actions">
          <button id="themeToggle" class="icon-btn" type="button" title="Changer de thème" aria-label="Changer de thème"></button>
          <form method="POST" action="/logout"><button class="btn-ghost btn-sm" type="submit">${icon('logOut')} Se déconnecter</button></form>
        </div>
      </div>
    </div>
  </header>

  <main class="content">
    <section class="panel">
      <h2>Requête</h2>

      <div class="toolbar">
        <label><span class="field-title">id min</span><input type="number" id="from" value="1" min="1"></label>
        <label><span class="field-title">id max</span><input type="number" id="to" value="1000" min="1"></label>
        <label><span class="field-title">taille de page</span><input type="number" id="limit" value="${COUPA_MAX_PAGE_SIZE}" min="1" max="${COUPA_MAX_PAGE_SIZE}"></label>
      </div>

      <div class="filters-block">
        <span class="field-title">Filtres avancés (combinés en ET)</span>
        <div id="filterRows"></div>
        <button id="addFilterBtn" class="btn-ghost btn-sm" type="button">${icon('plus')} Ajouter un filtre</button>
      </div>

      <label><span class="field-title">Champs à récupérer (JSON, syntaxe "fields" de l'API Coupa)</span>
        <textarea id="fields" rows="4">${escapeHtml(JSON.stringify(DEFAULT_FIELDS, null, 2))}</textarea>
      </label>

      <label><span class="field-title">URL d'appel (générée depuis les champs ci-dessus, modifiable directement)</span>
        <input type="text" id="callUrl">
      </label>
      <div class="actions actions-tight">
        <button id="resetUrlBtn" class="btn-ghost btn-sm" type="button">${icon('refresh')} Régénérer depuis les champs</button>
      </div>

      <details>
        <summary>Champs disponibles sur supplier_information (${SUPPLIER_INFORMATION_FIELDS.length})</summary>
        <p class="field-ref-hint">
          Référence statique tirée de la
          <a href="https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/resources/reference-data-resources/supplier-information-api-supplier_information" target="_blank" rel="noopener">documentation officielle Coupa ↗</a>
          — les champs personnalisés propres à votre instance n'y figurent pas. Cliquez un champ pour l'ajouter au JSON ci-dessus.
        </p>
        <div id="fieldRef" class="field-ref">
          <table>
            <thead><tr><th>Champ</th><th>Description</th></tr></thead>
            <tbody>
              ${SUPPLIER_INFORMATION_FIELDS.map(
                (f) => `<tr><td><button type="button" class="field-add" data-field="${escapeHtml(f.name)}">${icon('plus')} ${escapeHtml(f.name)}</button></td><td>${escapeHtml(f.description)}</td></tr>`
              ).join('')}
            </tbody>
          </table>
        </div>
      </details>

      <hr class="sep-line">

      <div class="actions">
        <button id="fetchBtn" class="btn-primary" type="button">${icon('search')} Appeler l'API</button>
      </div>
    </section>

    <section class="panel">
      <h2>Résultat</h2>
      <nav id="breadcrumb"></nav>
      <div class="data-panel">
        <div class="grid-toolbar">
          <span id="status"></span>
          <button id="refreshBtn" class="icon-btn" type="button" title="Rafraîchir" aria-label="Rafraîchir">${icon('refresh')}</button>
        </div>
        <div id="grid"></div>
        <div class="grid-footer">
          <button id="prevBtn" class="btn-ghost btn-sm" type="button" disabled>${icon('chevronLeft')} Page précédente</button>
          <span id="pageInfo" class="muted"></span>
          <button id="nextBtn" class="btn-ghost btn-sm" type="button" disabled>Page suivante ${icon('chevronRight')}</button>
        </div>
      </div>
      <details>
        <summary>JSON brut</summary>
        <pre id="rawResult"></pre>
      </details>
    </section>
  </main>

  <script>
    const COUPA_INSTANCE = ${instanceJson};
    const MAX_PAGE_SIZE = ${COUPA_MAX_PAGE_SIZE};
    const FIELD_NAMES = ${JSON.stringify(SUPPLIER_INFORMATION_FIELDS.map((f) => f.name))};
    const FIELD_LABELS = ${JSON.stringify(FIELD_DESCRIPTIONS)};
    const FIELD_ENUMS = ${JSON.stringify(FIELD_ENUMS)};
    const FILTER_OPERATORS = ${JSON.stringify(FILTER_OPERATORS)};

    ${SORT_HELPERS_SCRIPT}

    const fetchBtn = document.getElementById('fetchBtn');
    const status = document.getElementById('status');
    const pageInfo = document.getElementById('pageInfo');
    const refreshBtn = document.getElementById('refreshBtn');
    const fieldsInput = document.getElementById('fields');
    const breadcrumbEl = document.getElementById('breadcrumb');
    const gridEl = document.getElementById('grid');
    const rawResult = document.getElementById('rawResult');
    const callUrlInput = document.getElementById('callUrl');
    const resetUrlBtn = document.getElementById('resetUrlBtn');
    const fromInput = document.getElementById('from');
    const toInput = document.getElementById('to');
    const limitInput = document.getElementById('limit');
    const filterRowsEl = document.getElementById('filterRows');
    const addFilterBtn = document.getElementById('addFilterBtn');

    // --- Filtres avancés : lignes champ + opérateur + valeur, combinées en
    // ET dans l'URL d'appel (field[operator]=value, comme documenté par
    // Coupa). Aucune ligne par défaut ; "id min"/"id max" couvrent déjà le
    // cas le plus courant. ---
    function fieldOptionsHtml() {
      return FIELD_NAMES.map((n) => '<option value="' + n + '">' + n + '</option>').join('');
    }
    function operatorOptionsHtml() {
      return FILTER_OPERATORS.map((o) => '<option value="' + o.value + '">' + o.label + '</option>').join('');
    }

    function createFilterRow() {
      const row = document.createElement('div');
      row.className = 'filter-row';
      row.innerHTML =
        '<select class="filter-field">' + fieldOptionsHtml() + '</select>' +
        '<select class="filter-op">' + operatorOptionsHtml() + '</select>' +
        '<input class="filter-value" type="text" placeholder="valeur">' +
        '<button type="button" class="filter-remove" title="Retirer ce filtre">${icon('x')}</button>';
      return row;
    }

    addFilterBtn.addEventListener('click', () => {
      filterRowsEl.appendChild(createFilterRow());
    });
    filterRowsEl.addEventListener('click', (event) => {
      if (!event.target.classList.contains('filter-remove')) return;
      event.target.closest('.filter-row').remove();
      syncUrlFromFields(currentOffset || 0);
    });
    filterRowsEl.addEventListener('input', () => syncUrlFromFields(currentOffset || 0));
    filterRowsEl.addEventListener('change', () => syncUrlFromFields(currentOffset || 0));

    function collectFilters() {
      return Array.from(filterRowsEl.querySelectorAll('.filter-row'))
        .map((row) => ({
          field: row.querySelector('.filter-field').value,
          operator: row.querySelector('.filter-op').value,
          value: row.querySelector('.filter-value').value,
        }))
        .filter((f) => f.field && f.value !== '');
    }

    // --- URL d'appel : reflète en direct id min/max, taille de page et
    // fields tant que l'utilisateur ne l'a pas éditée à la main. Dès qu'il y
    // touche, elle devient la seule source de vérité (y compris pour des
    // paramètres hors UI) jusqu'à un clic sur "Régénérer". ---
    let urlManuallyEdited = false;

    function buildCallUrl(offset) {
      const u = new URL('https://' + COUPA_INSTANCE + '/api/supplier_information');
      u.searchParams.set('fields', fieldsInput.value.trim());
      u.searchParams.set('id[gt_or_eq]', fromInput.value);
      u.searchParams.set('id[lt_or_eq]', toInput.value);
      collectFilters().forEach(({ field, operator, value }) => {
        const key = operator ? field + '[' + operator + ']' : field;
        u.searchParams.append(key, value);
      });
      u.searchParams.set('offset', String(offset));
      u.searchParams.set('limit', limitInput.value);
      return u.toString();
    }

    function syncUrlFromFields(offset) {
      if (urlManuallyEdited) return;
      try {
        JSON.parse(fieldsInput.value);
      } catch {
        return; // don't overwrite the preview with a broken fields JSON
      }
      callUrlInput.value = buildCallUrl(offset);
    }

    callUrlInput.addEventListener('input', () => { urlManuallyEdited = true; });
    resetUrlBtn.addEventListener('click', () => {
      urlManuallyEdited = false;
      syncUrlFromFields(currentOffset || 0);
    });
    [fromInput, toInput, limitInput, fieldsInput].forEach((el) => {
      el.addEventListener('input', () => syncUrlFromFields(currentOffset || 0));
    });

    function getEffectiveUrl(offset) {
      if (urlManuallyEdited) {
        const u = new URL(callUrlInput.value);
        u.searchParams.set('offset', String(offset));
        callUrlInput.value = u.toString();
        return u.toString();
      }
      const built = buildCallUrl(offset);
      callUrlInput.value = built;
      return built;
    }

    // --- Grille dynamique : les colonnes sont déduites à la volée des clés
    // réellement présentes dans les données reçues, et tout objet/tableau
    // imbriqué se navigue en cliquant dessus (empilé dans navStack). ---
    let navStack = [];
    let currentRefs = {};
    let sortState = { col: null, dir: 1 };
    const ICON_SORT_UP = ${JSON.stringify(icon('chevronUp'))};
    const ICON_SORT_DOWN = ${JSON.stringify(icon('chevronDown'))};

    function isPlainObject(v) {
      return v !== null && typeof v === 'object' && !Array.isArray(v);
    }

    function columnLabel(key) {
      return FIELD_LABELS[key] || key;
    }

    const ISO_DATE_RE = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}/;

    // Formats a leaf value for display. "key" (the field/column name, when
    // known) drives the "user friendly" extras: booleans as Oui/Non, ISO
    // dates in fr-FR local format, known static enums (diversities,
    // inco_terms) decoded, and FK ids (commodity_id, currency_id...)
    // resolved via currentRefs (filled server-side, see loadPage).
    function formatPrimitive(value, key) {
      if (value === null || value === undefined) return '';
      if (typeof value === 'boolean') return value ? 'Oui' : 'Non';

      if (key && currentRefs[key] && Object.prototype.hasOwnProperty.call(currentRefs[key], value)) {
        return currentRefs[key][value] + ' (' + value + ')';
      }
      if (key && FIELD_ENUMS[key] && Object.prototype.hasOwnProperty.call(FIELD_ENUMS[key], value)) {
        return FIELD_ENUMS[key][value] + ' (' + value + ')';
      }
      if (typeof value === 'string' && ISO_DATE_RE.test(value)) {
        const d = new Date(value);
        if (!Number.isNaN(d.getTime())) return d.toLocaleString('fr-FR');
      }

      return String(value);
    }

    function summarize(value) {
      if (Array.isArray(value)) return value.length + ' élément(s)';
      if (isPlainObject(value)) return Object.keys(value).length + ' propriété(s)';
      return '';
    }

    function makeDrillButton(label, value) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'drill';
      btn.textContent = '▸ ' + summarize(value);
      btn.title = label;
      btn.addEventListener('click', () => {
        navStack.push({ label, data: value });
        renderCurrent();
      });
      return btn;
    }

    function renderArray(items) {
      if (items.length === 0) {
        const p = document.createElement('p');
        p.className = 'empty';
        p.textContent = '(vide)';
        return p;
      }

      const allPrimitive = items.every((it) => !isPlainObject(it) && !Array.isArray(it));
      const table = document.createElement('table');

      if (allPrimitive) {
        table.innerHTML = '<thead><tr><th>valeur</th></tr></thead>';
        const tbody = document.createElement('tbody');
        items.forEach((it) => {
          const tr = document.createElement('tr');
          const td = document.createElement('td');
          td.textContent = formatPrimitive(it);
          tr.appendChild(td);
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        return table;
      }

      const columns = [];
      items.forEach((it) => {
        if (isPlainObject(it)) {
          Object.keys(it).forEach((k) => { if (!columns.includes(k)) columns.push(k); });
        }
      });

      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      columns.forEach((col) => {
        const th = document.createElement('th');
        th.className = 'sortable';
        th.title = col;
        const label = document.createElement('span');
        label.textContent = columnLabel(col);
        th.appendChild(label);
        if (sortState.col === col) {
          const span = document.createElement('span');
          span.className = 'sort-icon';
          span.innerHTML = sortState.dir === 1 ? ICON_SORT_UP : ICON_SORT_DOWN;
          th.appendChild(span);
        }
        th.addEventListener('click', () => {
          sortState = sortState.col === col ? { col, dir: sortState.dir * -1 } : { col, dir: 1 };
          items.sort((a, b) => {
            const av = isPlainObject(a) ? a[col] : undefined;
            const bv = isPlainObject(b) ? b[col] : undefined;
            return compareValues(av, bv) * sortState.dir;
          });
          rerenderGridOnly();
        });
        headRow.appendChild(th);
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      items.forEach((item, rowIdx) => {
        const tr = document.createElement('tr');
        if (!isPlainObject(item)) {
          const td = document.createElement('td');
          td.colSpan = columns.length || 1;
          td.textContent = formatPrimitive(item);
          tr.appendChild(td);
        } else {
          columns.forEach((col) => {
            const td = document.createElement('td');
            const value = item[col];
            if (Array.isArray(value) || isPlainObject(value)) {
              td.appendChild(makeDrillButton('ligne ' + (rowIdx + 1) + ' \\u203a ' + col, value));
            } else {
              const text = formatPrimitive(value, col);
              td.textContent = text;
              td.title = text;
            }
            tr.appendChild(td);
          });
        }
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      return table;
    }

    function renderObject(obj) {
      const table = document.createElement('table');
      table.innerHTML = '<thead><tr><th>propriété</th><th>valeur</th></tr></thead>';
      const tbody = document.createElement('tbody');
      Object.entries(obj).forEach(([key, value]) => {
        const tr = document.createElement('tr');
        const th = document.createElement('td');
        th.textContent = columnLabel(key);
        th.title = key;
        tr.appendChild(th);
        const td = document.createElement('td');
        if (Array.isArray(value) || isPlainObject(value)) {
          td.appendChild(makeDrillButton(key, value));
        } else {
          const text = formatPrimitive(value, key);
          td.textContent = text;
          td.title = text;
        }
        tr.appendChild(td);
      });
      table.appendChild(tbody);
      return table;
    }

    function renderValue(data) {
      if (Array.isArray(data)) return renderArray(data);
      if (isPlainObject(data)) return renderObject(data);
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = formatPrimitive(data);
      return p;
    }

    function renderBreadcrumb() {
      breadcrumbEl.innerHTML = '';
      navStack.forEach((entry, idx) => {
        if (idx > 0) {
          const sep = document.createElement('span');
          sep.className = 'sep';
          sep.textContent = '\\u203a';
          breadcrumbEl.appendChild(sep);
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'crumb';
        btn.textContent = entry.label;
        btn.addEventListener('click', () => {
          navStack = navStack.slice(0, idx + 1);
          renderCurrent();
        });
        breadcrumbEl.appendChild(btn);
      });
    }

    // Re-renders the grid only (no breadcrumb rebuild, no sort reset) — used
    // after clicking a column header to sort, so the current sort sticks.
    function rerenderGridOnly() {
      gridEl.innerHTML = '';
      gridEl.appendChild(renderValue(navStack[navStack.length - 1].data));
    }

    // Full re-render for actual navigation (drill-down, breadcrumb, fresh
    // fetch): resets sorting since the columns/rows are a different dataset.
    function renderCurrent() {
      sortState = { col: null, dir: 1 };
      renderBreadcrumb();
      rerenderGridOnly();
    }

    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');

    let currentOffset = 0;
    let currentHasMore = false;

    function setPaginationButtons() {
      prevBtn.disabled = currentOffset <= 0;
      nextBtn.disabled = !currentHasMore;
    }

    async function loadPage(offset) {
      let callUrl;
      try {
        callUrl = getEffectiveUrl(offset);
      } catch (err) {
        status.textContent = '';
        breadcrumbEl.innerHTML = '';
        gridEl.innerHTML = '';
        rawResult.textContent = 'Erreur : URL d\\'appel invalide (' + err.message + ').';
        return;
      }

      fetchBtn.disabled = true;
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      status.textContent = 'Appel de l\\'API en cours...';
      pageInfo.textContent = '';
      breadcrumbEl.innerHTML = '';
      gridEl.innerHTML = '';
      rawResult.textContent = '';

      try {
        const res = await fetch('/api/supplier-information?url=' + encodeURIComponent(callUrl));
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || ('Erreur HTTP ' + res.status));
        }

        currentOffset = data.offset;
        currentHasMore = data.hasMore;
        currentRefs = data.refs || {};

        status.textContent = data.count + ' enregistrement(s)';
        pageInfo.textContent = data.count > 0 ? (data.offset + 1) + '–' + (data.offset + data.count) : '';
        rawResult.textContent = JSON.stringify(data.records, null, 2);
        navStack = [{ label: 'Résultats (offset ' + data.offset + ', ' + data.count + ')', data: data.records }];
        renderCurrent();
      } catch (err) {
        status.textContent = '';
        gridEl.innerHTML = '';
        rawResult.textContent = 'Erreur : ' + err.message;
      } finally {
        fetchBtn.disabled = false;
        setPaginationButtons();
      }
    }

    fetchBtn.addEventListener('click', () => loadPage(0));
    refreshBtn.addEventListener('click', () => loadPage(currentOffset));
    prevBtn.addEventListener('click', () => {
      const limit = Number(limitInput.value) || MAX_PAGE_SIZE;
      loadPage(Math.max(0, currentOffset - limit));
    });
    nextBtn.addEventListener('click', () => {
      const limit = Number(limitInput.value) || MAX_PAGE_SIZE;
      loadPage(currentOffset + limit);
    });

    syncUrlFromFields(0);

    // --- Référence de champs : clic sur "+ nom_du_champ" ajoute ce nom au
    // tableau JSON du champ "fields" ci-dessus (no-op si le JSON actuel
    // n'est pas un tableau, ou si le champ y figure déjà). ---
    const fieldRefEl = document.getElementById('fieldRef');
    fieldRefEl.addEventListener('click', (event) => {
      const btn = event.target.closest('.field-add');
      if (!btn) return;

      let current;
      try {
        current = JSON.parse(fieldsInput.value);
      } catch {
        return;
      }
      if (!Array.isArray(current)) return;

      const name = btn.dataset.field;
      if (!current.includes(name)) {
        current.push(name);
        fieldsInput.value = JSON.stringify(current, null, 2);
        syncUrlFromFields(currentOffset || 0);
      }
    });
  </script>
  <script>${THEME_TOGGLE_SCRIPT}</script>
</body>
</html>`;
}

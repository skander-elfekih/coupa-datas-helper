import { DEFAULT_FIELDS } from './supplierInformation.js';

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

const baseStyles = `
  :root { color-scheme: light dark; }
  body {
    font-family: system-ui, sans-serif;
    max-width: 1100px;
    margin: 3rem auto;
    padding: 0 1rem;
  }
  body.narrow { max-width: 420px; }
  .card { border: 1px solid #8884; border-radius: 8px; padding: 1.5rem; }
  h1 { font-size: 1.25rem; margin-top: 0; }
  h2 { font-size: 1rem; }
  label { display: block; margin-bottom: 0.75rem; font-size: 0.9rem; }
  input, textarea { display: block; width: 100%; padding: 0.5rem; margin-top: 0.25rem; box-sizing: border-box; font-family: inherit; }
  textarea { font-family: ui-monospace, monospace; font-size: 0.85rem; resize: vertical; }
  button { padding: 0.5rem 1rem; cursor: pointer; }
  button.secondary { background: none; }
  .error { color: #c0392b; }
  .toolbar { display: flex; gap: 0.75rem; align-items: end; flex-wrap: wrap; margin-bottom: 1rem; }
  .toolbar label { margin-bottom: 0; }
  .toolbar input { width: 8rem; }
  .row { display: flex; justify-content: space-between; align-items: center; }
  .actions { display: flex; gap: 0.75rem; margin-bottom: 1rem; }
  pre { background: #8881; padding: 1rem; border-radius: 6px; overflow: auto; max-height: 50vh; }
  #status, #schemaStatus { font-size: 0.9rem; opacity: 0.8; margin-bottom: 0.5rem; }
  details { margin-bottom: 1rem; }
  summary { cursor: pointer; font-size: 0.9rem; }

  #breadcrumb { font-size: 0.85rem; margin-bottom: 0.5rem; min-height: 1.2rem; }
  #breadcrumb button.crumb { background: none; border: none; padding: 0; color: #2a67c8; cursor: pointer; text-decoration: underline; font-size: inherit; }
  #breadcrumb button.crumb:last-child { color: inherit; text-decoration: none; cursor: default; font-weight: 600; }
  #breadcrumb .sep { opacity: 0.5; margin: 0 0.35rem; }

  #grid { overflow: auto; max-height: 55vh; border: 1px solid #8884; border-radius: 6px; margin-bottom: 1rem; }
  #grid table { border-collapse: collapse; width: 100%; font-size: 0.85rem; }
  #grid th, #grid td { border-bottom: 1px solid #8883; border-right: 1px solid #8882; padding: 0.4rem 0.6rem; text-align: left; max-width: 22rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #grid thead th { position: sticky; top: 0; background: Canvas; }
  #grid tbody tr:hover { background: #8881; }
  #grid button.drill { background: none; border: none; padding: 0; color: #2a67c8; cursor: pointer; text-decoration: underline; font-size: inherit; }
  #grid p.empty { padding: 1rem; opacity: 0.7; margin: 0; }
`;

export function loginPage({ error } = {}) {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Coupa Data Helper — Connexion</title>
<style>${baseStyles}</style>
</head>
<body class="narrow">
  <main class="card">
    <h1>Connexion</h1>
    ${error ? `<p class="error">${escapeHtml(error)}</p>` : ''}
    <form method="POST" action="/login">
      <label>Utilisateur
        <input type="text" name="username" autocomplete="username" required autofocus>
      </label>
      <label>Mot de passe
        <input type="password" name="password" autocomplete="current-password" required>
      </label>
      <button type="submit">Se connecter</button>
    </form>
  </main>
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
</head>
<body>
  <main class="card">
    <div class="row">
      <h1>Coupa — supplier_information</h1>
      <form method="POST" action="/logout"><button type="submit">Se déconnecter</button></form>
    </div>

    <div class="toolbar">
      <label>id min <input type="number" id="from" value="1" min="1"></label>
      <label>id max <input type="number" id="to" value="1000" min="1"></label>
      <label>taille de page <input type="number" id="limit" value="200" min="1" max="200"></label>
    </div>

    <label>Champs à récupérer (JSON, syntaxe "fields" de l'API Coupa)
      <textarea id="fields" rows="4">${escapeHtml(JSON.stringify(DEFAULT_FIELDS, null, 2))}</textarea>
    </label>

    <label>URL d'appel (générée depuis les champs ci-dessus, modifiable directement)
      <input type="text" id="callUrl">
    </label>
    <div class="actions">
      <button id="resetUrlBtn" class="secondary" type="button">↻ Régénérer depuis les champs</button>
    </div>

    <details>
      <summary>Découvrir les champs disponibles sur supplier_information</summary>
      <div class="actions">
        <button id="schemaBtn" class="secondary" type="button">Interroger le schéma Coupa</button>
      </div>
      <p id="schemaStatus"></p>
      <pre id="schemaResult"></pre>
    </details>

    <div class="actions">
      <button id="fetchBtn" type="button">Appeler l'API</button>
      <button id="prevBtn" class="secondary" type="button" disabled>&larr; Page précédente</button>
      <button id="nextBtn" class="secondary" type="button" disabled>Page suivante &rarr;</button>
    </div>

    <p id="status"></p>
    <nav id="breadcrumb"></nav>
    <div id="grid"></div>
    <details>
      <summary>JSON brut</summary>
      <pre id="rawResult"></pre>
    </details>
  </main>

  <script>
    const COUPA_INSTANCE = ${instanceJson};

    const fetchBtn = document.getElementById('fetchBtn');
    const status = document.getElementById('status');
    const fieldsInput = document.getElementById('fields');
    const breadcrumbEl = document.getElementById('breadcrumb');
    const gridEl = document.getElementById('grid');
    const rawResult = document.getElementById('rawResult');
    const callUrlInput = document.getElementById('callUrl');
    const resetUrlBtn = document.getElementById('resetUrlBtn');
    const fromInput = document.getElementById('from');
    const toInput = document.getElementById('to');
    const limitInput = document.getElementById('limit');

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

    function isPlainObject(v) {
      return v !== null && typeof v === 'object' && !Array.isArray(v);
    }

    function formatPrimitive(value) {
      if (value === null || value === undefined) return '';
      if (typeof value === 'boolean') return value ? 'vrai' : 'faux';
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
        th.textContent = col;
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
              const text = formatPrimitive(value);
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
        th.textContent = key;
        tr.appendChild(th);
        const td = document.createElement('td');
        if (Array.isArray(value) || isPlainObject(value)) {
          td.appendChild(makeDrillButton(key, value));
        } else {
          const text = formatPrimitive(value);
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

    function renderCurrent() {
      renderBreadcrumb();
      gridEl.innerHTML = '';
      gridEl.appendChild(renderValue(navStack[navStack.length - 1].data));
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

        status.textContent = data.count + ' enregistrement(s) (offset ' + data.offset + ').';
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
    prevBtn.addEventListener('click', () => {
      const limit = Number(limitInput.value) || 200;
      loadPage(Math.max(0, currentOffset - limit));
    });
    nextBtn.addEventListener('click', () => {
      const limit = Number(limitInput.value) || 200;
      loadPage(currentOffset + limit);
    });

    syncUrlFromFields(0);

    const schemaBtn = document.getElementById('schemaBtn');
    const schemaStatus = document.getElementById('schemaStatus');
    const schemaResult = document.getElementById('schemaResult');

    schemaBtn.addEventListener('click', async () => {
      schemaBtn.disabled = true;
      schemaStatus.textContent = 'Interrogation du schéma...';
      schemaResult.textContent = '';

      try {
        const res = await fetch('/api/supplier-information/schema');
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || ('Erreur HTTP ' + res.status));
        }

        schemaStatus.textContent = 'Réponse Coupa (HTTP ' + data.status + ', ' + (data.contentType || 'type inconnu') + ') :';
        schemaResult.textContent = data.body;
      } catch (err) {
        schemaStatus.textContent = '';
        schemaResult.textContent = 'Erreur : ' + err.message;
      } finally {
        schemaBtn.disabled = false;
      }
    });
  </script>
</body>
</html>`;
}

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
    max-width: 720px;
    margin: 3rem auto;
    padding: 0 1rem;
  }
  .card { border: 1px solid #8884; border-radius: 8px; padding: 1.5rem; }
  h1 { font-size: 1.25rem; margin-top: 0; }
  label { display: block; margin-bottom: 0.75rem; font-size: 0.9rem; }
  input { display: block; width: 100%; padding: 0.5rem; margin-top: 0.25rem; box-sizing: border-box; }
  button { padding: 0.5rem 1rem; cursor: pointer; }
  .error { color: #c0392b; }
  .toolbar { display: flex; gap: 0.75rem; align-items: end; flex-wrap: wrap; margin-bottom: 1rem; }
  .toolbar label { margin-bottom: 0; }
  .toolbar input { width: 8rem; }
  .row { display: flex; justify-content: space-between; align-items: center; }
  pre { background: #8881; padding: 1rem; border-radius: 6px; overflow: auto; max-height: 60vh; }
  #status { font-size: 0.9rem; opacity: 0.8; }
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
<body>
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

export function appPage() {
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
      <label>taille de lot <input type="number" id="batchSize" value="200" min="1" max="200"></label>
      <button id="fetchBtn" type="button">Appeler l'API</button>
    </div>

    <p id="status"></p>
    <pre id="result"></pre>
  </main>

  <script>
    const btn = document.getElementById('fetchBtn');
    const status = document.getElementById('status');
    const result = document.getElementById('result');

    btn.addEventListener('click', async () => {
      const from = document.getElementById('from').value;
      const to = document.getElementById('to').value;
      const batchSize = document.getElementById('batchSize').value;

      btn.disabled = true;
      status.textContent = 'Appel de l\\'API en cours...';
      result.textContent = '';

      try {
        const params = new URLSearchParams({ from, to, batchSize });
        const res = await fetch('/api/supplier-information?' + params.toString());
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || ('Erreur HTTP ' + res.status));
        }

        status.textContent = data.count + ' enregistrement(s).';
        result.textContent = JSON.stringify(data.records, null, 2);
      } catch (err) {
        status.textContent = '';
        result.textContent = 'Erreur : ' + err.message;
      } finally {
        btn.disabled = false;
      }
    });
  </script>
</body>
</html>`;
}

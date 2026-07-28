# coupa-datas-helper

Petit outil en ligne de commande (Node.js) pour interroger l'API Coupa
`supplier_information`, avec authentification OAuth2 (client credentials) et
secrets externalisés dans un fichier `.env` non versionné.

Aucune dépendance npm : le script utilise `fetch` et
`process.loadEnvFile()`, tous deux natifs à partir de Node 20.6+.

## 1. Créer le compte admin Coupa (client OAuth2)

Dans Coupa (`Setup > Integrations > OAuth2/OpenID Connect Clients`), créez un
client dédié à cet outil :

- Type : `Confidential`
- Grant type : `client_credentials`
- Scope : au minimum celui qui donne accès en lecture à `supplier_information`
  (ex. `core.supplier_information.read` — à adapter selon les scopes exposés
  par votre instance)

Notez le `client_id` et le `client_secret` générés : ce sont les valeurs
`admin_id` / `admin_pwd` du compte admin.

## 2. Configurer les secrets

```bash
cp .env.example .env
```

Puis renseignez dans `.env` :

| Variable          | Description                                              |
| ----------------- | ---------------------------------------------------------- |
| `COUPA_INSTANCE`  | Hôte Coupa, sans protocole (`servier-dev.coupahost.com`) |
| `COUPA_ADMIN_ID`  | `client_id` du compte admin OAuth2                       |
| `COUPA_ADMIN_PWD` | `client_secret` du compte admin OAuth2                   |
| `COUPA_SCOPES`    | Scopes OAuth2 requis (séparés par des espaces)           |
| `COUPA_API_KEY`   | Optionnel, si l'instance exige aussi une clé API statique |

`.env` est dans `.gitignore` : ne le committez jamais. Si un secret a été
exposé accidentellement, régénérez le `client_secret` côté Coupa.

## 3. Utilisation

```bash
node bin/cli.js --from 1 --to 1000
```

Options :

- `--from <id>` / `--to <id>` : bornes (incluses) sur `id`, filtrées via
  `id[gt_or_eq]` / `id[lt_or_eq]` comme dans l'appel Coupa d'origine
- `--batch-size <n>` : taille des tranches d'id / de pages interrogées
  (défaut 200)
- `--fields <json>` : personnalise le paramètre `fields` de l'API (défaut :
  `["id",{"supplier_information_addresses":["id","kind"]}]`)
- `--output <file>` : écrit le résultat JSON dans un fichier plutôt que stdout

L'outil récupère automatiquement un token OAuth2 (mis en cache jusqu'à
expiration), paginue par tranches d'id, et rejoue les appels en cas de 401
(token expiré), 429 (rate limit) ou erreur 5xx transitoire.

## Structure

```
bin/cli.js                    Point d'entrée CLI
src/config.js                 Chargement/validation des variables d'env
src/authClient.js              Récupération + cache du token OAuth2
src/coupaApiClient.js          Appel HTTP générique avec retry
src/supplierInformation.js     Construction des requêtes + pagination
src/supplierInformation.test.js  Test (mock de fetch, aucun appel réseau)
```

## Tests

```bash
node --test src/*.test.js
```

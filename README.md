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
| `WEBAPP_ADMIN_USER` | Identifiant de connexion à la page web (voir section 4) |
| `WEBAPP_ADMIN_PWD`  | Mot de passe de connexion à la page web                 |
| `PORT`              | Port d'écoute de la page web (défaut 3000)              |

`.env` est dans `.gitignore` : ne le committez jamais. Si un secret a été
exposé accidentellement, régénérez le `client_secret` côté Coupa.

`WEBAPP_ADMIN_USER`/`WEBAPP_ADMIN_PWD` sont **distincts** de
`COUPA_ADMIN_ID`/`COUPA_ADMIN_PWD` : ce sont les identifiants qu'un humain
tape dans le formulaire de connexion de la page web ; le secret OAuth2 Coupa,
lui, reste uniquement côté serveur et n'est jamais envoyé au navigateur.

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

## 4. Page web (login + bouton)

```bash
npm run web
```

Ouvre un serveur local sur `http://localhost:3000` (port configurable via
`PORT`) :

- `/login` : formulaire de connexion avec `WEBAPP_ADMIN_USER`/`WEBAPP_ADMIN_PWD`
- une fois connecté (cookie de session en mémoire, 8h), la page affiche des
  champs `id min` / `id max` / `taille de lot` et un bouton **Appeler l'API**
  qui déclenche côté serveur le même appel que le CLI, et affiche le résultat
  JSON à l'écran
- `/logout` déconnecte

Le navigateur ne voit jamais `COUPA_ADMIN_ID`/`COUPA_ADMIN_PWD` : seul le
serveur Node les utilise pour obtenir le token OAuth2 et interroger Coupa.

## Ne pas "déployer" cet outil comme un service

C'est un script CLI à usage ponctuel, pas un serveur. Il n'y a volontairement
aucun script `start` dans `package.json` : sur des plateformes comme Heroku,
Vercel ou Azure App Service, un script `start` est auto-exécuté comme
processus principal dès que l'app démarre, ce qui déclencherait un appel à
l'API Coupa au boot avec les valeurs par défaut. Lancez-le uniquement à la
demande, depuis un terminal, avec `node bin/cli.js ...` (ou
`npm run fetch -- --from 1 --to 1000`).

## Structure

```
bin/cli.js                    Point d'entrée CLI
bin/web.js                    Point d'entrée serveur web
src/config.js                 Chargement/validation des variables d'env
src/authClient.js              Récupération + cache du token OAuth2
src/coupaApiClient.js          Appel HTTP générique avec retry
src/supplierInformation.js     Construction des requêtes + pagination
src/webServer.js               Routes HTTP (login/logout/page/API)
src/session.js                 Sessions en mémoire (cookie HttpOnly)
src/authGate.js                Vérification des identifiants de la page web
src/views.js                   Pages HTML (login, page principale)
src/supplierInformation.test.js  Test (mock de fetch, aucun appel réseau)
```

## Tests

```bash
node --test src/*.test.js
```

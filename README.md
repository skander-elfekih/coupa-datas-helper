# coupa-datas-helper

Petit outil en ligne de commande (Node.js) pour interroger l'API Coupa
`supplier_information`, avec authentification OAuth2 (client credentials) et
secrets externalisés dans un fichier `.env` non versionné.

Aucune dépendance npm : le script utilise `fetch` et
`process.loadEnvFile()`, tous deux natifs à partir de Node 20.6+.

Notes de référence sur l'API Coupa elle-même (pagination, opérateurs de
filtre, syntaxe `fields`, etc., avec sources) : [docs/coupa-api-notes.md](docs/coupa-api-notes.md).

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
  (défaut 50 — [Coupa plafonne toute requête GET à 50 enregistrements](https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/get-started-with-the-api/querying-options),
  peu importe la valeur demandée)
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
- une fois connecté (cookie de session en mémoire, 8h), atterrit sur `/` :
  un menu central listant les ressources Coupa disponibles dans l'outil.
  Une seule entrée pour l'instant : **Supplier Information**, qui mène à
  `/supplier-information`

Habillage commun à toutes les pages (`src/views.js`) :

- **Icônes SVG intégrées** (aucune police d'icônes/CDN externe — pictogrammes
  génériques dessinés à la main, `currentColor` pour s'adapter au thème)
- **Bouton clair/sombre** en haut à droite : bascule explicite en plus du
  suivi automatique de la préférence système, persistée dans
  `localStorage` (clé `chd-theme`) et appliquée avant l'affichage de la page
  (script bloquant dans `<head>`) pour éviter un flash du mauvais thème
- **Grille façon outil pro** : barre d'outils (compteur de résultats +
  bouton rafraîchir) et pied de page de pagination encadrant la grille comme
  un seul panneau bordé, **en-têtes de colonnes triables** (clic pour trier
  croissant/décroissant, avec indicateur ▲/▼) sur la recherche simple comme
  sur le mode avancé

### 4.1 Recherche simple (`/supplier-information`)

Pensée pour un utilisateur non technique : pas de JSON, pas d'URL, pas
d'opérateurs, pas d'ID à connaître.

- 4 champs en langage clair : **Nom** (recherche partielle), **Numéro
  fournisseur** (recherche partielle), **Région** (menu déroulant : Amériques,
  EMEA, APAC, Japon) et **Type d'organisation** (menu déroulant : Société,
  Particulier, Partenariat...) — les libellés sont traduits, les valeurs
  envoyées à Coupa restent celles documentées (`AMER`, `Corporation`...)
- Colonnes fixes et pertinentes : identifiant, nom, numéro, statut, région,
  type d'organisation, site web, secteur d'activité, **acheteur** (résolu en
  nom grâce à `src/referenceLookup.js`, pas juste un ID)
  — voir `SIMPLE_DEFAULT_FIELDS` / `SIMPLE_FIELD_LABELS_FR` dans `src/views.js`
- Une recherche se lance au chargement de la page (liste des 50 premiers
  fournisseurs par défaut) et à chaque clic sur **Rechercher** ou touche
  Entrée dans un champ texte
- **‹ Précédent** / **Suivant ›** pour parcourir les résultats par page de
  50 (le plafond Coupa), sans jamais afficher de numéro d'offset
- Lien discret **Mode avancé →** vers `/supplier-information/advanced` pour
  qui a besoin de plus de contrôle

### 4.2 Mode avancé (`/supplier-information/advanced`)

L'outil technique complet, pour un utilisateur à l'aise avec l'API : des
champs `id min` / `id max` / `taille de page`, un champ **Champs à
récupérer** (JSON éditable, syntaxe `fields` de l'API Coupa — pré-rempli
avec la valeur par défaut mais modifiable librement) et un bouton
**Appeler l'API**

- **URL d'appel visible et modifiable** : un champ affiche l'URL Coupa
  complète qui sera appelée (`https://<instance>/api/supplier_information?
  fields=...&id[gt_or_eq]=...`), reconstruite en direct à partir des champs
  ci-dessus. Vous pouvez l'éditer directement — dès que vous y touchez, elle
  devient la source de vérité utilisée pour l'appel (permet d'ajouter des
  paramètres Coupa non exposés par l'UI, voire d'appeler un autre chemin
  `/api/...`). Le bouton **↻ Régénérer depuis les champs** revient au mode
  automatique. Le serveur n'utilise que le chemin et la query string de
  cette URL : l'hôte tapé est ignoré et l'appel part toujours vers
  `COUPA_INSTANCE` avec les vraies credentials serveur, donc éditer l'URL ne
  permet pas de rediriger l'appel ailleurs
- **Pagination** : chaque clic ne récupère qu'**une page** Coupa à la fois
  (`limit`/`offset` dans l'URL d'appel, plafonné à **50** — Coupa ignore
  toute valeur de `limit` supérieure et ne renvoie jamais plus de 50
  enregistrements par appel GET, quoi que vous demandiez), pas toute la
  plage `id min`-`id max` d'un coup. Les boutons **Page précédente** /
  **Page suivante** avancent/reculent d'une page en ajustant `offset` (y
  compris dans une URL éditée à la main) ; "Page suivante" est désactivé dès
  que la page reçue contient moins d'enregistrements que `taille de page`
  (signe qu'il n'y en a plus après)
- **Champs disponibles sur supplier_information** (repliable) : liste
  statique d'une centaine de champs, transcrite de la
  [documentation officielle Coupa](https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/resources/reference-data-resources/supplier-information-api-supplier_information)
  (`src/supplierInformationFields.js`). Cliquer un champ l'ajoute au JSON du
  champ "Champs à récupérer" ci-dessus. Les champs personnalisés propres à
  votre instance n'y figurent pas — vérifiez la doc si besoin
- **Filtres avancés** : section "+ Ajouter un filtre" pour composer des
  conditions `champ` + `opérateur` (contains, gt, lt, in, blank...) + `valeur`,
  combinées en ET avec `id min`/`id max` dans l'URL d'appel — plus besoin
  d'écrire `field[operator]=valeur` à la main. Le champ se choisit dans la
  même liste que la référence de champs ci-dessous
- Le résultat s'affiche dans une **grille dynamique** : les colonnes sont
  déduites à la volée des clés réellement présentes dans la réponse (donc
  elles varient selon les `fields` demandés), avec leur libellé descriptif
  en en-tête (nom technique en info-bulle). Une cellule contenant un objet
  ou un tableau imbriqué (ex. `supplier_information_addresses`) affiche un
  bouton `▸` : cliquer dessus navigue dans cette sous-donnée avec sa propre
  grille, et le fil d'Ariane en haut permet de remonter. Le JSON brut reste
  disponible dans un panneau repliable.
- **Valeurs formatées pour la lecture** : booléens en Oui/Non, dates ISO en
  format local (`fr-FR`), codes de diversité fournisseur, Incoterms, région
  et type d'organisation décodés (`src/supplierInformationEnums.js`) — ce
  formatage et la résolution d'ID ci-dessous s'appliquent aussi à la
  recherche simple, puisque les deux pages passent par le même endpoint
- **ID de référence résolus automatiquement** : `commodity_id`,
  `currency_id`, `buyer_id`/`user_id`/`created_by`/`updated_by`,
  `payment_term_id`/`payment_terms_id`, `shipping_term_id` sont affichés
  avec leur libellé (`Nom (id)`) plutôt que l'id brut, via un appel Coupa à
  la volée (`/api/commodities`, `/api/currencies`, `/api/users`,
  `/api/payment_terms`, `/api/shipping_terms`) mis en cache en mémoire côté
  serveur (`src/referenceLookup.js` — pas de base de données, juste un
  cache qui vit le temps du process). Nécessite que le champ concerné soit
  inclus dans "Champs à récupérer" pour avoir une valeur à résoudre.
  D'autres ID (`tax_code_id`, `country_of_operation_id`...) ne sont pas
  résolus : leur ressource Coupa cible n'a pas été confirmée dans la doc,
  voir `docs/coupa-api-notes.md`
- `/logout` déconnecte

Le navigateur ne voit jamais `COUPA_ADMIN_ID`/`COUPA_ADMIN_PWD` : seul le
serveur Node les utilise pour obtenir le token OAuth2 et interroger Coupa.

## 5. Déploiement de la page web (Railway, etc.)

`npm start` lance `bin/web.js` — c'est le script que les plateformes comme
Railway/Heroku exécutent automatiquement au démarrage du conteneur. Le CLI
(`bin/cli.js`) n'est lui **jamais** lancé automatiquement : il n'a pas de
script `start` et reste à usage ponctuel, depuis un terminal
(`npm run fetch -- --from 1 --to 1000`).

Pour déployer la page web sur Railway :

1. Connectez le repo au projet Railway (Railpack détecte automatiquement un
   projet Node via `package.json` et `npm start`).
2. Dans les variables d'environnement du service Railway, définissez
   **toutes** les variables listées à l'étape 2 (`COUPA_INSTANCE`,
   `COUPA_ADMIN_ID`, `COUPA_ADMIN_PWD`, `COUPA_SCOPES`, `WEBAPP_ADMIN_USER`,
   `WEBAPP_ADMIN_PWD`) — sans elles, le serveur refuse de démarrer et le
   déploiement échoue immédiatement avec `Startup failed: Missing required
   environment variable: ...` dans les logs. Ne mettez pas `PORT` : Railway
   l'injecte automatiquement.
3. Le serveur écoute sur `0.0.0.0` (pas seulement `localhost`), requis pour
   être joignable depuis l'extérieur du conteneur.

Si le déploiement échoue encore après ça, la vraie cause est dans les lignes
de log juste avant `railpack process exited with an error` — regardez le
message `Startup failed: ...` ou la stack trace associée.

## Structure

```
bin/cli.js                    Point d'entrée CLI
bin/web.js                    Point d'entrée serveur web
src/config.js                 Chargement/validation des variables d'env
src/authClient.js              Récupération + cache du token OAuth2
src/coupaApiClient.js          Appel HTTP générique avec retry
src/supplierInformation.js     Construction des requêtes + pagination
src/supplierInformationFields.js  Référence statique des champs (doc Coupa)
src/supplierInformationEnums.js   Enums documentés (diversités, Incoterms)
src/referenceLookup.js         Résolution des ID de référence, cache en mémoire
src/webServer.js               Routes HTTP (login/logout/accueil/page/API)
src/session.js                 Sessions en mémoire (cookie HttpOnly)
src/authGate.js                Vérification des identifiants de la page web
src/views.js                   Pages HTML (login, accueil, page supplier_information)
src/*.test.js                  Tests (mock de fetch, aucun appel réseau)
```

## Tests

```bash
node --test src/*.test.js
```

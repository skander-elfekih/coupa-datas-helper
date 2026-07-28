# Notes sur l'API Coupa (Core API / REST)

Notes de référence rassemblées en lisant la documentation officielle Coupa,
pour éviter de re-deviner ces détails plus tard. Sources citées à chaque
section — si un comportement semble contredire ces notes, la doc (ou un test
contre une vraie instance) fait foi, pas ce fichier.

Sources principales :
- https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/get-started-with-the-api
- https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/get-started-with-the-api/arguments
- https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/get-started-with-the-api/querying-options
- https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/get-started-with-the-api/api-return-formats
- https://docs.coupa.com/en/developer-documentation/the-coupa-core-api/resources/reference-data-resources/supplier-information-api-supplier_information
- https://compass.coupa.com/fr-fr/products/product-documentation/integration-docs/the-coupa-core-api (page d'index, peu de contenu direct)

## Base URL et ressources

Chaque ressource est exposée sous `/api/{resource_name}` sur l'hôte propre au
client : `https://{instance_name}.coupahost.com/api/{resource}`. Toujours en
HTTPS. Exemple : `https://companyname.coupahost.com/api/users`.

## Authentification

OpenID Connect (OIDC) via OAuth 2.0. Les anciennes API Keys sont dépréciées
au profit d'OAuth 2.0 / OIDC. Flow `client_credentials` confirmé fonctionnel
(ce dépôt l'utilise).

## Méthodes supportées

- `GET` (index/show) — retourne JSON ou XML.
- `PUT /api/{resource}/{id}` — update, un seul enregistrement par requête.
- `POST /api/{resource}` — create.
- **Pas de suppression via l'API** — seule l'inactivation (PUT) est possible.

Le header `content-type` et `content-accept` doivent être identiques
(cohérence XML vs JSON).

## Pagination — point important, source de bug réel

> "We allow up to 50 records per API GET to keep processing speeds more
> efficient [...] If you need to get more than 50 records, you can rerun
> API get with an offset."

- **Plafond dur : 50 enregistrements par appel GET**, quelle que soit la
  valeur demandée. Pas de paramètre pour l'augmenter.
- Pagination via `offset=` uniquement (pas de paramètre `limit` documenté
  côté Coupa — ce dépôt en envoie un par habitude REST, Coupa l'ignore
  probablement, mais ça ne fait pas de mal).
- Exemple doc : `?offset=50` puis `?offset=100` pour les tranches suivantes.
- **Piège** : ne jamais supposer qu'une page pleine == la taille demandée.
  Toujours avancer l'offset du nombre **réel** d'éléments reçus et boucler
  jusqu'à une page vide, pas jusqu'à "page.length === limite demandée". (Ce
  dépôt avait ce bug avant correction — cf. `src/supplierInformation.js` et
  son test `keeps paginating when Coupa returns fewer records than the
  requested limit`.)
- Le point d'entrée racine d'une ressource sans filtre retourne "the first
  50 objects starting from ID 1".

## Filtrage — opérateurs (`Arguments` / `Querying Options`)

Syntaxe générale : `<url>?<attribute><[operator]>=<value>&...`

| Opérateur | Sens |
| --- | --- |
| *(aucun)* | égalité exacte |
| `contains` | contient (pas pour les dates) |
| `starts_with` | préfixe (pas pour les dates) |
| `ends_with` | suffixe (pas pour les dates) |
| `blank` | `true`/`false` |
| `gt` / `lt` | supérieur / inférieur |
| `gt_or_eq` / `lt_or_eq` | supérieur ou égal / inférieur ou égal |
| `not_eq` | différent de |
| `in` / `not_in` | dans / hors d'une liste de valeurs |

Exemples :
```
?status=active
?updated_at[gt_or_eq]=2010-12-31
?id[gt_or_eq]=1&id[lt_or_eq]=1000
```

Filtrer sur une collection imbriquée (one-to-many) : utiliser le nom pluriel
et ignorer le singulier imbriqué, ex. `order-lines[account][code]=a-c`.

**Underscores** : les tirets des noms d'éléments deviennent des underscores
dans les arguments d'URL (`from-currency` → `from_currency_id`).

**Dates** : ISO 8601 strict (`2010-03-25T18:38:00-07:00`). Sans heure/fuseau
= minuit UTC. Dans une URL, encoder `:` → `%3A` et `+` → `%2B`.

## Sélection des champs (`fields`)

Format JSON, passé en query param `fields` :
```
?fields=["id","invoice_number",{"invoice_lines":["id","line_num"]}]
```
Confirmé conforme à ce que ce dépôt utilise déjà
(`DEFAULT_FIELDS` dans `src/supplierInformation.js`).

Par défaut (sans `fields` ni `return_object`), Coupa retourne l'objet complet
avec toutes les associations — potentiellement lourd/lent.

## `return_object` (alternative/complément à `fields`)

Paramètre optionnel, 3 valeurs :
- `none` — rien (POST/PUT seulement)
- `limited` — seulement les IDs (`{"id":1}`), supporté GET/POST/PUT
- `shallow` — tous les attributs de l'objet + seulement IDs/clés naturelles
  des associations directes (1 niveau)

Doc note que `return_object=shallow` est amené à remplacer l'usage de
`fields` à terme ("nous suggérons ces filtres [fields] plutôt que le format
shallow [...] qui sera déprécié" — texte de la doc, formulation ambiguë sur
lequel des deux est réellement l'ancien/le nouveau, à re-vérifier si Coupa
publie une clarification).

## Pas de découverte de schéma via `OPTIONS`

Recherché explicitement dans la doc ("OPTIONS request") — aucun résultat
pertinent. Une requête `HTTP OPTIONS` pour obtenir la liste des champs
disponibles **n'est pas une fonctionnalité documentée Coupa**. Une version
précédente de cet outil supposait le contraire par analogie REST générique
— c'était une erreur, retirée. La vraie source pour la liste des champs
d'une ressource est sa page de doc dédiée (voir section suivante).

## Référence de champs par ressource

Chaque ressource a sa propre page doc listant ses éléments (nom, description,
type, requis, unique, valeurs autorisées). Exemple utilisé dans ce dépôt :
`Supplier Information API (/supplier_information)` — la liste transcrite (et
convertie tirets→underscores) vit dans `src/supplierInformationFields.js`.
Cette page indique aussi, pour ce endpoint précis :
- Nécessite les permissions API "SIM API" sur la clé/le client OAuth2,
  sinon `/api/supplier_information` est inaccessible même avec un client
  valide par ailleurs.
- Depuis R31, les champs `NULL` sont omis du payload (pas de clé du tout,
  pas juste `null`) — un système cible strict sur le schéma peut planter si
  ça n'est pas géré.
- Le champ `intl-tax-num` n'est pas filtrable ; passer par la ressource
  `Supplier Information Tax Registrations API` pour ce besoin.

## GraphQL

Coupa expose aussi une API GraphQL ("Introducing GraphQL" dans la doc) qui
permet de ne demander que les champs nécessaires et de réduire le nombre
d'appels. Pas exploré/utilisé dans ce dépôt — piste à creuser si le modèle
REST + `fields` devient limitant (ex. besoin de filtrer profondément dans des
sous-objets).

## CSV / Flat files

Alternative à l'API pour les imports/exports en masse (ex. mises à jour de
masse sur les fournisseurs). Hors scope de cet outil (qui cible l'API REST
en lecture), mentionné ici seulement comme repère si un besoin de bulk load
apparaît.

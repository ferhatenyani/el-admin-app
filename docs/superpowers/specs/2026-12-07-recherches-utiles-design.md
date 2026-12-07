# Page « Recherches » utile : design du lot 1

Date : 2026-12-07
Dépôts concernés : `admin` (page), `api` (données, endpoints, moteur de recherche), `user` (capture des clics)

## 1. Intention

La page actuelle ([SearchAnalytics.jsx](../../../src/pages/SearchAnalytics.jsx)) montre des chiffres bruts : volume, top 10, top 10 sans résultat, journal. Elle dit *ce que* les clients tapent, jamais *quoi en faire*. L'admin la consulte **chaque jour** et veut qu'elle l'aide à décider :

- quels livres stocker (demande non satisfaite) ;
- comment corriger la recherche du site (fautes, variantes, synonymes) ;
- quoi mettre en avant / en pub ;
- comprendre les clients.

**Le principe de la refonte :** la page s'ouvre sur une liste d'actions, pas sur des chiffres. Chaque chiffre est expliqué en une phrase de français simple, et chaque terme problématique a un diagnostic et une action en un clic.

## 2. Découpage global (pour mémoire)

| Lot | Contenu | Statut |
|-----|---------|--------|
| **1** | Boîte à actions + diagnostic pg_trgm, synonymes actifs sur le site, tendances, explorateur, demande vs stock, badge menu, **début de capture** clics + visiteur sur commande (sans écran) | **ce document** |
| 2 | Recherche → ventes (CA par terme), score de qualité de recherche | plus tard, utilise les données capturées au lot 1 |
| 3 | Liste d'attente client (site + WhatsApp) | plus tard |
| 4 | Idées pub & sections, résumé du jour | plus tard |

## 3. Objectifs, non-objectifs, anti-objectifs

**Objectifs (lot 1)**
1. Bandeau « À faire aujourd'hui » en haut de page.
2. Boîte à actions : chaque recherche sans résultat est classée **Faute de frappe / Livre absent / Bruit**, avec actions en un clic.
3. Les synonymes créés depuis l'admin **changent réellement** les résultats de la recherche du site.
4. Tendances : comparaison avec la période précédente (hausse, baisse, nouveaux termes), heures de recherche.
5. Demande vs stock : termes très cherchés dont les livres trouvés sont en rupture ou invisibles.
6. Explorateur : tous les termes, filtrables, avec une fiche détaillée par terme et un export CSV.
7. Badge sur « Recherches » dans le menu latéral = nombre de termes à traiter.
8. Commencer à enregistrer (sans écran) : clics sur un résultat de recherche, et `visitor_id` sur chaque commande.

**Non-objectifs** : écrans des lots 2 à 4 ; IA / LLM ; changer l'ordre de tri des résultats ; racinisation arabe.

**Anti-objectifs (échec même si « ça marche »)**
- Une page avec juste plus de graphiques et toujours rien à faire.
- Une action qui modifie le catalogue sans que l'admin le voie clairement (la création de livre ouvre toujours le formulaire, jamais de création silencieuse).
- Ralentir ou casser la recherche publique : la lecture des synonymes est en cache mémoire, l'enregistrement des clics est asynchrone et ne bloque jamais la navigation.

## 4. Approches envisagées

| Approche | Pour | Contre | Choix |
|----------|------|--------|-------|
| **A. pg_trgm dans PostgreSQL** | Rapide, gratuit, même base, réutilisable pour « Vouliez-vous dire » | Extension à activer (comme `unaccent`, déjà fait) | **Retenue par l'utilisateur** |
| B. Calcul dans le navigateur | Aucune migration | Charge tout le catalogue dans l'admin, limité à l'admin | écartée |
| C. Classement par IA (Claude) | Meilleur sur arabe/français translittéré | Coût par appel, clé à gérer, latence | écartée pour le lot 1 |

Style visuel (choix utilisateur) : **cohérent avec le reste de l'admin** (Tailwind, cartes blanches, en-tête dégradé bleu→violet, lucide, recharts, framer-motion), mais hiérarchie revue autour des actions.

## 5. La page

### 5.1 Croquis

```
┌ En-tête dégradé ─────────────────────────────────────────────────────────┐
│ Recherches                                [Aujourd'hui|7 j|30 j|90 j] [⤓ CSV] │
│ Ce que vos clients cherchent, et ce qu'il faut faire pour qu'ils le trouvent │
└──────────────────────────────────────────────────────────────────────────┘
┌ À faire aujourd'hui ─────────────────────────────────────────────────────┐
│ ✎ 4 fautes à corriger   📦 6 livres demandés absents   ⚠ 2 livres en rupture │
│ [agata christi ×12 → « Agatha Christie » ? (Ajouter le synonyme)]          │
│ [l'étranger camus ×8, absent du catalogue        (Créer le livre)]         │
│ [le petit prince ×7, en rupture de stock          (Voir le livre)]          │
└──────────────────────────────────────────────────────────────────────────┘
┌ Recherches ┐┌ Taux de réussite ┐┌ Demandes non satisfaites ┐┌ Nouveaux termes ┐
│ 1 240 ▲12 %││ 86 % ▲3 pts       ││ 174 ▼8 %                  ││ 37              │
│ ~~sparkline││ « 86 recherches   ││ sans résultat + en rupture││ jamais cherchés │
│            ││  sur 100 trouvent »││                           ││ avant           │
└────────────┘└───────────────────┘└───────────────────────────┘└─────────────────┘
[ À traiter (12) | Tendances | Demande vs stock | Toutes les recherches ]
 …contenu de l'onglet…
```

### 5.2 Chiffres clés (4 cartes)
Chaque carte : valeur, écart vs période précédente (▲ vert si bon, ▼ rouge si mauvais : le sens dépend de l'indicateur), mini-courbe, et une phrase d'explication. Une icône « ? » ouvre une infobulle « Qu'est-ce que ça veut dire ? ».
- **Recherches** : nombre de recherches.
- **Taux de réussite** = 1 − taux sans résultat. Plus parlant que « taux sans résultat ».
- **Demandes non satisfaites** = recherches sans résultat + recherches dont tous les livres trouvés sont en rupture ou invisibles. La seconde partie ne porte que sur les 50 termes analysés par l'onglet « Demande vs stock » (voir 5.5), ce qu'indique l'infobulle.
- **Nouveaux termes** = termes cherchés dans la période et jamais avant.

La période « Aujourd'hui » s'ajoute aux 7 / 30 / 90 jours (usage quotidien). La période précédente a la même durée et se termine où commence la période en cours.

### 5.3 Onglet « À traiter » (boîte à actions)
Liste des termes **sans résultat** dont le statut est `NOUVEAU`, groupés par diagnostic, triés par nombre de recherches. Chaque ligne affiche : terme, ×nombre de recherches, nombre de personnes distinctes, date de la dernière recherche, mini-histogramme, badge « nouveau » si cherché pour la première fois dans la période.

| Diagnostic | Règle | Actions |
|-----------|-------|---------|
| **Faute de frappe / variante** | meilleur titre ou auteur avec similarité trigramme ≥ seuil (proposé : `word_similarity` ≥ 0,5) | « Vouliez-vous dire **Agatha Christie** (12 livres) ? » → **Ajouter le synonyme** (1 clic), ou choisir une autre cible |
| **Livre absent** | ni résultat ni correspondance proche | **Créer le livre** (ouvre le formulaire Livres prérempli avec le titre), **À commander** (statut), **Ignorer** |
| **Bruit** | < 3 caractères, aucune lettre, ou 1 seule recherche par 1 seul visiteur et aucune correspondance | groupe replié par défaut, **Tout ignorer** |

Statuts d'un terme : `NOUVEAU` → `A_COMMANDER` | `TRAITE` | `IGNORE`. Une note libre est possible. Un terme `TRAITE` qui revient **encore sans résultat** après la date de traitement repasse en `NOUVEAU` avec un badge « revient ». Un sous-filtre permet de voir les termes « À commander », qui forment la liste d'achats.

Toute action affiche une confirmation brève (toast) et peut être annulée (« Annuler » dans le toast).

### 5.4 Onglet « Tendances »
- Courbe des recherches par jour, **période en cours superposée à la période précédente** (en gris).
- Trois listes : **En hausse** (plus forte hausse en absolu, min. 3 recherches), **En baisse**, **Nouveaux**, chacune avec l'écart en %.
- Carte de chaleur **jour de la semaine × heure** (heure d'Alger) : quand les clients cherchent, utile pour programmer les pubs.

### 5.5 Onglet « Demande vs stock »
Pour les 50 termes **avec résultats** les plus cherchés de la période, on relance la recherche du catalogue et on classe :
- **En rupture** : tous les livres trouvés ont `stockQuantity = 0` (hors précommande).
- **Invisibles** : tous les livres trouvés sont inactifs ou `visibleInCatalog = false`.
Chaque ligne montre les livres concernés (couverture, titre, stock) avec un lien vers le livre dans l'admin.

### 5.6 Onglet « Toutes les recherches » (explorateur)
Tableau des termes agrégés (terme normalisé) : recherches, personnes, résultats moyens, statut, dernière date. Filtres : texte, avec/sans résultat, statut, « clients connectés seulement ». Pagination côté serveur. Export CSV de la vue filtrée.

Clic sur un terme → **fiche latérale** (panneau à droite) :
- historique jour par jour ;
- variantes réellement tapées (orthographes brutes) ;
- qui a cherché : clients connectés (liens vers leur fiche, comme aujourd'hui) + nombre de visiteurs anonymes ;
- livres que la recherche renvoie **aujourd'hui** (appel live) ;
- statut, note, synonyme éventuel, actions.

Le journal brut actuel (« Dernières recherches ») devient un sous-onglet de l'explorateur.

### 5.7 Badge menu
« Recherches » dans [Sidebar.jsx](../../../src/components/common/Sidebar.jsx) affiche une pastille rouge = nombre de termes `NOUVEAU` sans résultat, diagnostic ≠ Bruit, cherchés dans les 30 derniers jours. Rafraîchi toutes les 5 minutes (React Query `refetchInterval`), masqué si 0.

### 5.8 États
Chargement : squelettes. Aucune donnée : message expliquant que les recherches apparaîtront ici dès que des clients chercheront sur le site. Erreur : message + bouton « Réessayer ». Tout le texte est en français.

## 6. Backend (`api`)

### 6.1 Migration Liquibase (un changelog, ajouté à `master.xml`)
- `CREATE EXTENSION IF NOT EXISTS pg_trgm`.
- Table `search_term_status` : `normalized_term` (PK, 255), `status` (varchar enum), `note` (text, null), `handled_at` (timestamp, null), `updated_at`, `updated_by`.
- Table `search_synonym` : `id`, `term` (normalisé, unique), `target` (texte de recherche de remplacement), `created_at`, `created_by`.
- Table `search_click` : `id`, `normalized_term`, `book_id` (null), `pack_id` (null), `position` (null), `visitor_id`, `user_login`, `clicked_at`. Index sur (`normalized_term`, `clicked_at`).
- Colonne `visitor_id` (varchar 64, null) sur la table des commandes.
- Index sur `search_log(searched_at)` et `search_log(normalized_term)` s'ils n'existent pas.

### 6.2 Synonymes dans la recherche publique
Dans [BookSpecifications.searchByText](../../../../api/src/main/java/com/oussamabenberkane/espritlivre/service/specs/BookSpecifications.java), si le terme normalisé correspond à un synonyme, la recherche porte sur **le terme d'origine OU la cible** (OR). Les synonymes sont chargés en mémoire (petite table) et le cache est vidé à chaque création ou suppression. `SearchLog` continue d'enregistrer le terme tapé et le nombre réel de résultats. Les suggestions (`getSuggestions`) appliquent la même règle.

### 6.3 Endpoints (admin, sous `/api/admin/search-logs`, réservés à ROLE_ADMIN)
| Méthode | Chemin | Rôle |
|---------|--------|------|
| GET | `/overview?days=` | 4 KPI période en cours + précédente, mini-courbes, compteurs « à faire », 3 actions prioritaires |
| GET | `/inbox?days=&status=` | termes sans résultat + diagnostic + suggestion (cible, nb de livres) + compteurs + mini-histogramme |
| PUT | `/terms/status` | `{term, status, note}` (le terme passe dans le corps : il peut contenir `/`) |
| GET/POST/DELETE | `/synonyms` | gérer les synonymes |
| GET | `/trends?days=` | courbe en cours + précédente, hausse / baisse / nouveaux |
| GET | `/heatmap?days=` | comptes par (jour de semaine, heure), fuseau Africa/Algiers |
| GET | `/demand-stock?days=` | termes en rupture / invisibles + livres concernés |
| GET | `/terms?days=&q=&results=&status=&loggedIn=&page=&size=` | explorateur |
| GET | `/term?term=&days=` | fiche détaillée |
| GET | `/export.csv?days=&…filtres` | CSV (séparateur `;`, UTF-8 avec BOM pour Excel) |
| GET | `/badge` | nombre pour la pastille |

Les endpoints actuels restent en place (le journal paginé est réutilisé).

Le diagnostic est calculé à la demande (catalogue de quelques milliers de livres au plus, scan séquentiel acceptable) avec `word_similarity(term, unaccent(lower(title)))` et la même chose sur `author.name`. Seuil et règles de bruit dans des constantes faciles à ajuster.

### 6.4 Capture pour le lot 2 (sans écran)
- Endpoint public `POST /api/search-clicks` `{term, bookId?, packId?, position?}` avec l'en-tête `X-Visitor-Id`. Il valide, tronque, enregistre en `@Async`, répond 204 et ne renvoie jamais d'erreur bloquante.
- Création de commande : on enregistre l'en-tête `X-Visitor-Id` dans `order.visitor_id`.

## 7. Site public (`user`)
Quand un visiteur clique un livre ou un pack depuis une liste de résultats de recherche ou depuis les suggestions ([SearchSuggestions.jsx](../../../../user/src/components/common/SearchSuggestions.jsx), page Produits avec `search`), on envoie `POST /api/search-clicks` en tâche de fond (sans attendre la réponse, erreurs ignorées).

## 8. Admin (`admin`)
- [SearchAnalytics.jsx](../../../src/pages/SearchAnalytics.jsx) est découpé en composants dans `src/components/search/` (en-tête, à faire, KPI, un composant par onglet, fiche latérale).
- [searchAnalyticsApi.js](../../../src/services/searchAnalyticsApi.js) gagne les nouvelles fonctions.
- Livres : [Books.jsx](../../../src/pages/Books.jsx) lit `?create=1&title=…` pour ouvrir `BookForm` en création avec le titre prérempli (sans `id`, donc création et non édition).
- Sidebar : pastille (voir 5.7).
- L'onglet et la période sont gardés dans l'URL (`?tab=&days=`) pour pouvoir partager ou recharger la vue.

## 9. Contraintes
- Interface en français, monnaie DZD, fuseau Africa/Algiers.
- La stack actuelle uniquement : React 19, React Query, Tailwind 4, recharts, framer-motion, lucide. Aucune nouvelle dépendance front sans raison forte.
- L'admin n'a pas de tests. Côté `api`, on ajoute des tests JUnit pour le service (diagnostic, statuts, synonymes, périodes), dans l'esprit des tests existants.
- Le travail se fait sur la branche actuelle (`master`) de chaque dépôt, sans créer de branche (choix de l'utilisateur). Pas de commit sans accord.
- Déploiement : la migration active `pg_trgm`. Le rôle de la base doit pouvoir créer une extension, comme pour `unaccent`.

## 10. Laissé au développeur
Seuils exacts (similarité, bruit, « en hausse »), découpage fin des composants, textes d'aide (courts et en français simple), couleurs dans la palette existante, forme exacte des DTO.

# Page « Recherches » utile (lot 1) : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** transformer la page admin « Recherches » en boîte à actions (diagnostic des recherches sans résultat, synonymes actifs sur le site, tendances, demande vs stock, explorateur, badge menu) et commencer à capturer clics et visiteur sur commande.

**Architecture :** l'API Spring (`api`) calcule tout (pg_trgm pour le diagnostic) et expose des endpoints admin agrégés. L'admin React affiche et agit. Le site public envoie les clics en tâche de fond.

**Tech Stack :** Spring Boot 3.4 / Java 17 / JPA / Liquibase / PostgreSQL (`unaccent`, `pg_trgm`), JUnit 5 + Mockito. React 19, React Query 5, Tailwind 4, recharts, framer-motion, lucide.

**Spec :** [docs/superpowers/specs/2026-12-07-recherches-utiles-design.md](../specs/2026-12-07-recherches-utiles-design.md)

Chemins Java abrégés : `J/` = `api/src/main/java/com/oussamabenberkane/espritlivre/`, `T/` = `api/src/test/java/com/oussamabenberkane/espritlivre/`, `R/` = `api/src/main/resources/config/liquibase/`.

## Global Constraints

- Interface et messages en **français** ; dates via `admin/src/utils/format.js` (`fr-FR`) ; fuseau métier **Africa/Algiers**.
- Aucune nouvelle dépendance front ni back.
- Endpoints admin sous `/api/admin/search-logs/**` (ROLE_ADMIN déjà imposé par `SecurityConfiguration`).
- Un terme passe **toujours en paramètre de requête** (`?term=`), jamais en variable de chemin (les termes contiennent `/`, `?`, `#`).
- Normalisation d'un terme = `SearchLogService.normalize` existant (minuscules, espaces compactés). Les clés `search_term_status.normalized_term`, `search_synonym.term` et `search_click.normalized_term` utilisent cette normalisation.
- Statuts : `NEW`, `TO_ORDER`, `HANDLED`, `IGNORED`. Diagnostics : `TYPO`, `MISSING`, `NOISE`.
- Seuils dans des constantes : `TYPO_MIN_SIMILARITY = 0.5`, `NOISE_MIN_LENGTH = 3`, `RISING_MIN_COUNT = 3`, `DEMAND_STOCK_TOP_N = 50`, `INBOX_LIMIT = 100`.
- Travail sur la branche courante de chaque dépôt (`master`), pas de nouvelle branche. Les commits ne se font qu'avec l'accord de l'utilisateur. Les étapes « Commit » ci-dessous sont donc à regrouper et à confirmer.
- React Query : `staleTime 5 min`, `signal` transmis aux services, `invalidateQueries(['search-logs'])` après chaque mutation.

## Review Focus

1. **Termes arabes** (`أجاثا كريستي`) : `unaccent` ne fait rien, mais pg_trgm fonctionne. Le diagnostic ne doit pas planter et doit classer le terme (Task 3, test `classify_arabicTermWithoutMatch_isMissing`).
2. **Termes avec `/`, `&`, `%`, apostrophes** (`l'étranger`, `50% remise`) : statut, fiche et synonyme doivent fonctionner (Task 5, test `updateStatus_termWithSlashAndApostrophe`).
3. **Base vide / période sans données** : tous les endpoints renvoient des zéros et des listes vides, jamais 500 ; la page montre l'état vide (Task 4, test `overview_emptyPeriod_returnsZeros`).
4. **Limites de jour** : une recherche faite à 23h30 heure d'Alger compte pour ce jour-là, pas pour le lendemain en UTC (Task 4, test `trend_bucketsByAlgiersDay`).
5. **Synonyme circulaire ou identique** (`a → a`, `a → b` puis `b → a`) : refusé ou sans effet, jamais de boucle ni de double comptage (Task 2, test `synonym_selfOrChain_rejectedOrNotChained`).

---

### Task 1 : Migration et entités

**Files :**
- Create : `R/changelog/20261207000000_search_insights.xml`
- Modify : `R/master.xml` (inclure avant le needle JHipster)
- Create : `J/domain/SearchTermStatus.java`, `J/domain/SearchSynonym.java`, `J/domain/SearchClick.java`, `J/domain/enumeration/SearchTermState.java`
- Modify : `J/domain/Order.java` (+ `visitorId`)
- Create : `J/repository/SearchTermStatusRepository.java`, `J/repository/SearchSynonymRepository.java`, `J/repository/SearchClickRepository.java`

**Interfaces :**
- Produces :
  - `enum SearchTermState { NEW, TO_ORDER, HANDLED, IGNORED }`
  - `SearchTermStatus(@Id String normalizedTerm, SearchTermState status, String note, Instant handledAt, Instant updatedAt, String updatedBy)`
  - `SearchSynonym(Long id, String term, String target, Instant createdAt, String createdBy)`, avec `term` unique
  - `SearchClick(Long id, String normalizedTerm, Long bookId, Long packId, Integer position, String visitorId, String userLogin, Instant clickedAt)`
  - `Order.visitorId` (`String`, colonne `visitor_id` varchar 64)
  - `SearchSynonymRepository.findByTerm(String) : Optional<SearchSynonym>`, `existsByTerm(String)`
  - `SearchTermStatusRepository extends JpaRepository<SearchTermStatus, String>`

- [ ] **Step 1 :** écrire le changelog : `CREATE EXTENSION IF NOT EXISTS pg_trgm` (dans un `<sql>` comme `20260214120000_add_unaccent_extension.xml`), les 3 tables avec séquences `search_synonym_seq` / `search_click_seq` (`allocationSize = 1`, comme `search_log_seq`), la colonne `visitor_id` sur la table des commandes (nom réel de la table à lire dans `Order.java @Table`), et des index `search_log(searched_at)`, `search_log(normalized_term)`, `search_click(normalized_term, clicked_at)` avec `preConditions onFail="MARK_RAN"` + `indexExists` négatif.
- [ ] **Step 2 :** entités et repositories selon Interfaces, dans le style de `SearchLog.java`.
- [ ] **Step 3 :** `./mvnw -q compile`. Attendu : BUILD SUCCESS.
- [ ] **Step 4 :** Commit (`feat(search): tables statut, synonymes, clics + visitor_id commande`).

### Task 2 : Synonymes appliqués à la recherche publique

**Files :**
- Create : `J/service/SearchSynonymService.java`
- Modify : `J/service/specs/BookSpecifications.java` (`searchByText`), `J/service/BookService.java` (`getSuggestions`)
- Test : `T/service/SearchSynonymServiceTest.java`

**Interfaces :**
- Consumes : `SearchSynonymRepository` (Task 1)
- Produces :
  - `SearchSynonymService.resolve(String rawTerm) : Optional<String>`, qui renvoie la cible si le terme normalisé a un synonyme. Lecture en cache mémoire (`volatile Map<String,String>`, rechargé à la création ou suppression et au premier appel).
  - `create(String term, String target, String login) : SearchSynonymDTO`, qui lève `BadRequestAlertException` (clé `synonymselforchain`) si `normalize(term).equals(normalize(target))`, si `target` est lui-même un terme de synonyme, ou si `term` est déjà la cible d'un synonyme. Met à jour le statut du terme à `HANDLED`.
  - `delete(Long id)`, `findAll() : List<SearchSynonymDTO>`
  - `record SearchSynonymDTO(Long id, String term, String target, Instant createdAt)`
  - `BookSpecifications.searchByText(String term, Optional<String> synonymTarget)` : `OR` du prédicat existant appliqué au terme et à la cible. L'ancienne signature à un argument délègue avec `Optional.empty()`.

- [ ] **Step 1 : tests qui échouent** (Mockito, pas de contexte Spring) :
  - `resolve_knownTerm_returnsTarget` : synonyme `agata christi → agatha christie`, `resolve("  Agata  Christi ")` = `Optional.of("agatha christie")`
  - `resolve_unknownTerm_empty`
  - `synonym_selfOrChain_rejectedOrNotChained` : `create("camus","Camus")` lève ; avec `a→b` existant, `create("b","c")` lève et `create("x","a")` lève
  - `create_invalidatesCache` : `resolve` voit le nouveau synonyme sans redémarrage
- [ ] **Step 2 :** `./mvnw -q test -Dtest=SearchSynonymServiceTest`. Attendu : FAIL (classe absente).
- [ ] **Step 3 :** implémenter le service. Brancher `BookService.findAll...` (là où `searchByText(search)` est appelé, ligne ~284) et `getSuggestions` (le `searchPattern` devient un `OR` des deux motifs). `SearchLog` garde le terme tapé.
- [ ] **Step 4 :** relancer le test. Attendu : PASS. Puis `./mvnw -q test -Dtest=TextNormalizationUtilsTest` pour vérifier qu'il n'y a pas de régression.
- [ ] **Step 5 :** Commit.

### Task 3 : Diagnostic des recherches sans résultat

**Files :**
- Create : `J/service/SearchDiagnosisService.java`
- Modify : `J/repository/SearchLogRepository.java` (requête native de similarité)
- Test : `T/service/SearchDiagnosisServiceTest.java`

**Interfaces :**
- Produces :
  - `enum Diagnosis { TYPO, MISSING, NOISE }` (imbriqué dans le service ou dans `service/dto`)
  - `record CatalogMatch(String label, String kind /* "BOOK" | "AUTHOR" */, double similarity, long bookCount)`
  - `SearchLogRepository.findBestCatalogMatch(String term) : Optional<CatalogMatchProjection>` : SQL natif, `UNION ALL` de `word_similarity(:term, unaccent(lower(b.title)))` sur les livres non supprimés et de `word_similarity(:term, unaccent(lower(a.name)))` (avec `count` des livres de l'auteur), `ORDER BY sim DESC LIMIT 1`. Le terme est passé par `unaccent(lower(:term))`.
  - `static Diagnosis classify(String term, long searchCount, long distinctSearchers, Optional<CatalogMatch> best)` : fonction **pure**, dans cet ordre :
    1. `best` présent et `similarity >= TYPO_MIN_SIMILARITY` → `TYPO`
    2. `term.strip().length() < NOISE_MIN_LENGTH` ou aucun `Character.isLetter` → `NOISE`
    3. `searchCount == 1 && distinctSearchers <= 1` → `NOISE`
    4. sinon → `MISSING`
  - `diagnose(String term, long count, long distinct) : DiagnosisResult(Diagnosis diagnosis, CatalogMatch suggestion /* null si pas TYPO */)`

- [ ] **Step 1 : tests de `classify`** :
  - `classify_closeMatch_isTypo` (`"agata christi"`, 12, 5, match 0.62) → `TYPO`
  - `classify_shortTerm_isNoise` (`"ab"`) ; `classify_digitsOnly_isNoise` (`"1234"`)
  - `classify_singleSearchNoMatch_isNoise` (`"zzqx livre"`, 1, 1, empty)
  - `classify_repeatedNoMatch_isMissing` (`"l'étranger camus"`, 8, 6, match 0.3) → `MISSING`
  - `classify_arabicTermWithoutMatch_isMissing` (`"أجاثا كريستي"`, 4, 3, empty) → `MISSING`
- [ ] **Step 2 :** lancer. Attendu : FAIL.
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** lancer. Attendu : PASS.
- [ ] **Step 5 :** Commit.

### Task 4 : Service d'analyse (KPI, à traiter, tendances, heures, stock, explorateur, badge, CSV)

**Files :**
- Create : `J/service/SearchInsightsService.java`, `J/service/SearchPeriod.java`, `J/service/dto/search/*.java` (records ci-dessous)
- Modify : `J/repository/SearchLogRepository.java` (requêtes agrégées)
- Test : `T/service/SearchPeriodTest.java`, `T/service/SearchInsightsServiceTest.java`

**Interfaces :**
- Consumes : `SearchDiagnosisService.diagnose` (Task 3), `SearchTermStatusRepository` (Task 1), `BookService` / `BookSpecifications.searchByText` (Task 2)
- Produces (records dans `service/dto/search`) :
  - `SearchPeriod.of(int days, Clock clock)` → `start, end, previousStart, previousEnd` (`Instant`). `days = 0` signifie « Aujourd'hui » : depuis minuit Africa/Algiers, la période précédente étant hier entier.
  - `Kpi(long value, Long previous, Double deltaPct, List<Long> sparkline)`
  - `OverviewDTO(Kpi searches, Kpi successRatePct, Kpi unmet, Kpi newTerms, TodoCounts todo, List<InboxItemDTO> topActions /* 3 max */)`
  - `TodoCounts(long typos, long missing, long outOfStock)`
  - `InboxItemDTO(String term, Diagnosis diagnosis, SearchTermState status, long count, long distinctSearchers, Instant lastSearchedAt, boolean isNew, boolean isReturning, CatalogMatch suggestion, List<Long> daily)`
  - `TrendsDTO(List<TrendPoint> current, List<TrendPoint> previous, List<TermDelta> rising, List<TermDelta> falling, List<TermDelta> newTerms)`, `TrendPoint(LocalDate date, long count)`, `TermDelta(String term, long current, long previous, Double deltaPct)`
  - `HeatCell(int dayOfWeek /* 1=lundi */, int hour, long count)`
  - `DemandStockDTO(List<DemandStockItem> outOfStock, List<DemandStockItem> invisible)`, `DemandStockItem(String term, long count, List<BookBrief> books)`, `BookBrief(Long id, String title, Integer stock, String coverUrl)`
  - `TermRowDTO(String term, long count, long distinctSearchers, double avgResults, SearchTermState status, Instant lastSearchedAt)`
  - `TermDetailDTO(String term, List<TrendPoint> daily, List<VariantCount> variants, List<String> userLogins, long anonymousVisitors, SearchTermState status, String note, SearchSynonymDTO synonym, DiagnosisResult diagnosis)`, `VariantCount(String raw, long count)`
  - méthodes `overview(int days)`, `inbox(int days, SearchTermState status)`, `trends(int days)`, `heatmap(int days)`, `demandStock(int days)`, `terms(int days, String q, String results /* all|zero|some */, SearchTermState status, boolean loggedInOnly, Pageable)`, `term(String term, int days)`, `badge() : long`, `exportCsv(int days, …filtres) : String`, `updateStatus(String term, SearchTermState status, String note, String login)`
- Règles (de la spec) :
  - statut absent = `NEW` ; `isReturning` = statut `HANDLED` avec une recherche sans résultat **après** `handledAt`. Ces termes sont renvoyés comme `NEW`.
  - la boîte « À traiter » ne garde que `resultsCount = 0` et le statut demandé (`NEW` par défaut) ; elle est limitée à `INBOX_LIMIT` et triée par `count` décroissant.
  - `successRatePct = 100 × (1 − zero/total)` ; `unmet = zéro résultat + somme des recherches des termes outOfStock/invisible de demandStock`.
  - `newTerms` = termes dont la première recherche (de tout l'historique) est dans la période.
  - « En hausse » : `current >= RISING_MIN_COUNT`, tri par `current − previous` décroissant, 10 au plus ; « En baisse » par ordre inverse ; « Nouveaux » : `previous == 0`.
  - jours et heures regroupés en **Africa/Algiers** (SQL : `searched_at AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Algiers'`, selon le type de colonne : à vérifier dans le changelog `search_log`).
  - `badge` = termes à zéro résultat dans les 30 derniers jours, statut `NEW` (ou revenant), diagnostic ≠ `NOISE`.
  - CSV : séparateur `;`, BOM UTF-8, en-têtes `Terme;Recherches;Personnes;Résultats moyens;Statut;Dernière recherche`.
  - `updateStatus` fait un upsert ; `HANDLED` fixe `handledAt = now`.

- [ ] **Step 1 : tests qui échouent** :
  - `SearchPeriodTest.today_startsAtAlgiersMidnight` (horloge fixée au `2026-12-07T22:30:00Z`, soit 23:30 à Alger (UTC+1), donc `start = 2026-12-06T23:00:00Z`)
  - `SearchPeriodTest.thirtyDays_previousIsAdjacent` (`previousEnd == start`, même durée)
  - `trend_bucketsByAlgiersDay` : log à `2026-12-06T23:30:00Z` compté le `2026-12-07`
  - `overview_emptyPeriod_returnsZeros` : repos vides, donc `searches.value == 0`, `deltaPct == null`, `successRatePct.value == 100`, listes vides
  - `inbox_handledTermSearchedAgain_isReturning`
  - `rising_ignoresTermsBelowMinCount`
  - `csv_hasBomAndSemicolonHeader`
  - (le SQL natif n'est pas testable en Mockito : faire porter ces tests sur la logique Java, avec des projections simulées)
- [ ] **Step 2 :** lancer. Attendu : FAIL.
- [ ] **Step 3 :** implémenter les requêtes (`GROUP BY normalized_term`, `COUNT(DISTINCT coalesce(user_login, visitor_id))`, `min(searched_at)` sur tout l'historique pour « nouveaux ») et le service.
- [ ] **Step 4 :** lancer. Attendu : PASS.
- [ ] **Step 5 :** Commit.

### Task 5 : Endpoints admin, clics publics, visiteur sur commande

**Files :**
- Modify : `J/web/rest/SearchLogResource.java`
- Create : `J/web/rest/SearchClickResource.java`, `J/service/SearchClickService.java`
- Modify : `J/config/SecurityConfiguration.java` (permitAll `POST /api/search-clicks`, à côté de `/api/pixel/*`), `J/web/rest/OrderResource.java:108` (header `X-Visitor-Id` → `orderDTO`/entité `visitorId`), `OrderDTO` + mapper si nécessaire
- Test : `T/web/rest/SearchLogResourceTest.java` (MockMvc standalone + service mocké)

**Interfaces :**
- Consumes : Tasks 2 à 4
- Produces (tous sous `/api/admin/search-logs`, `days` validé `@Min(0) @Max(365)`) :
  - `GET /overview?days` → `OverviewDTO`
  - `GET /inbox?days&status` → `List<InboxItemDTO>`
  - `PUT /terms/status` body `{term, status, note}` → 204
  - `GET /synonyms` · `POST /synonyms` body `{term, target}` → `SearchSynonymDTO` · `DELETE /synonyms/{id}`
  - `GET /trends?days` · `GET /heatmap?days` · `GET /demand-stock?days`
  - `GET /terms?days&q&results&status&loggedIn&page&size` → `Page<TermRowDTO>` (en-têtes de pagination comme ailleurs)
  - `GET /term?term&days` → `TermDetailDTO`
  - `GET /export.csv?…` → `text/csv; charset=UTF-8`, `Content-Disposition: attachment; filename="recherches-YYYY-MM-DD.csv"`
  - `GET /badge` → `{ "count": n }`
  - Public : `POST /api/search-clicks` body `{term, bookId?, packId?, position?}` + header `X-Visitor-Id` → **toujours 204** (`@Async`, try/catch, tronquer comme `SearchLogService`, ignorer si `term` est vide ou si `bookId` et `packId` sont tous deux null)
- [ ] **Step 1 : tests** : `updateStatus_termWithSlashAndApostrophe` (body `{"term":"l'étranger / camus","status":"IGNORED"}` → 204, service appelé avec ce terme exact) ; `overview_daysOutOfRange_400` (`days=400`) ; `badge_returnsCountObject`.
- [ ] **Step 2 :** FAIL. **Step 3 :** implémenter. **Step 4 :** PASS, puis `./mvnw -q test` complet.
- [ ] **Step 5 :** Commit.

### Task 6 : Capture des clics côté site (`user`)

**Files :**
- Modify : `user/src/services/books.service.js` (ou le service le plus proche de `apiConfig.js`) : ajouter `trackSearchClick({ term, bookId, packId, position })`
- Modify : `user/src/pages/Products.jsx` (clic sur une carte livre/pack quand `searchParams.get('search')` est présent) et `user/src/components/common/SearchSuggestions.jsx` (`handleSuggestionClick` pour `BOOK_TITLE`, terme = `query`)

**Interfaces :** `trackSearchClick` envoie `POST /api/search-clicks` sans `await` côté appelant, avec `.catch(() => {})`. Il ne retarde jamais `navigate`.

- [ ] **Step 1 :** implémenter. Trouver dans `Products.jsx` le composant carte et son `onClick` / `Link`. La position correspond à l'index dans la page.
- [ ] **Step 2 :** vérifier dans le navigateur (si le site tourne) : une recherche, puis un clic, doit produire une requête `search-clicks` en 204 dans l'onglet réseau, et la navigation ne doit pas être retardée.
- [ ] **Step 3 :** Commit (dépôt `user`).

### Task 7 : Couche API admin + création de livre préremplie

**Files :**
- Modify : `admin/src/services/searchAnalyticsApi.js`
- Modify : `admin/src/pages/Books.jsx`

**Interfaces :**
- Produces : `getOverview(days, signal)`, `getInbox(days, status, signal)`, `updateTermStatus({term, status, note})`, `getSynonyms(signal)`, `createSynonym({term, target})`, `deleteSynonym(id)`, `getTrends(days, signal)`, `getHeatmap(days, signal)`, `getDemandStock(days, signal)`, `getTerms(params, signal)`, `getTermDetail(term, days, signal)`, `downloadCsv(params)` (blob → `<a download>`), `getBadge(signal)`
- `Books.jsx` : au montage, si `?create=1`, ouvrir `BookForm` en création (`editingBook = null`) avec `initialData = { title }` **sans `id`**. Vérifier que `BookForm` / `handleSubmit` choisissent création ou édition selon `id` et non selon la présence de `initialData`. Si ce n'est pas le cas, passer une prop `prefill` séparée. Retirer ensuite les paramètres de l'URL (`replace`).
- [ ] **Step 1 :** implémenter. **Step 2 :** `npm run lint`. Attendu : 0 erreur sur les fichiers touchés. **Step 3 :** Commit.

### Task 8 : Page, en-tête, KPI, « À faire aujourd'hui »

**Files :**
- Modify : `admin/src/pages/SearchAnalytics.jsx` (devient une coquille : en-tête, période et onglet dans l'URL via `useSearchParams`, `?days=30&tab=inbox` par défaut)
- Create : `admin/src/components/search/SearchHeader.jsx`, `KpiCards.jsx`, `TodayActions.jsx`, `HelpTip.jsx` (icône « ? » avec infobulle), `searchUi.js` (libellés FR des statuts et diagnostics, couleurs, `formatDelta`)

**Exigences :** périodes `Aujourd'hui (0) | 7 j | 30 j | 90 j`. Les 4 cartes de la spec §5.2 avec leur phrase d'explication. Le sens de la couleur du delta dépend de l'indicateur : hausse verte pour `searches`, `successRatePct` et `newTerms`, hausse rouge pour `unmet`. Un `delta` nul affiche « — ». « À faire » : 3 compteurs et 3 actions prioritaires avec leur bouton d'action, qui réutilise les mutations de la Task 9. Squelettes pendant le chargement, état vide, erreur avec « Réessayer ». Garder le style existant : en-tête dégradé `from-blue-600 to-purple-600`, cartes `rounded-2xl border-gray-200 shadow-sm`.
- [ ] **Step 1 :** suivre le skill `frontend-design:frontend-design` pour la hiérarchie et le détail visuel, en restant dans le style existant. **Step 2 :** implémenter. **Step 3 :** lint. **Step 4 :** Commit.

### Task 9 : Onglet « À traiter »

**Files :** Create `admin/src/components/search/InboxTab.jsx`, `InboxRow.jsx`, `useTermActions.js`

**Interfaces :** `useTermActions()` → `{ setStatus(term, status, note?), addSynonym(term, target), createBook(term) }`. `createBook` fait `navigate('/admin/books?create=1&title=' + encodeURIComponent(term))`. Chaque mutation invalide `['search-logs']` et affiche un toast via `useToast` avec un bouton « Annuler » qui remet l'état précédent (statut précédent, ou suppression du synonyme créé). Si `useToast` n'accepte pas d'action, ajouter une option `action: { label, onClick }` dans `useToast` et le composant `Toast`.

**Exigences :** trois groupes (Faute de frappe, Livre absent, Bruit replié avec « Tout ignorer »). Filtre de statut : À traiter / À commander / Traités / Ignorés. Une ligne TYPO montre « Vouliez-vous dire **{label}** ({bookCount} livres) ? », avec « Ajouter le synonyme » et un champ pour choisir une autre cible. Badges « nouveau » et « revient ». Mini-histogramme à partir de `daily`. Clic sur le terme → fiche (Task 12).
- [ ] Implémenter, lint, Commit.

### Task 10 : Onglet « Tendances »

**Files :** Create `admin/src/components/search/TrendsTab.jsx`, `HeatmapCard.jsx`

**Exigences :** `AreaChart` avec la période en cours en bleu et la précédente superposée en gris pointillé, alignées par index de jour. Trois listes (En hausse, En baisse, Nouveaux) avec l'écart en %. Heatmap 7 × 24 (lundi → dimanche, 0h → 23h) en grille CSS : intensité bleue proportionnelle au maximum, infobulle « mardi 21h : 34 recherches ».
- [ ] Implémenter (skill `dataviz` pour les couleurs et l'accessibilité), lint, Commit.

### Task 11 : Onglet « Demande vs stock »

**Files :** Create `admin/src/components/search/DemandStockTab.jsx`

**Exigences :** deux sections, « En rupture » et « Invisibles sur le site ». Chaque ligne affiche le terme, le nombre de recherches et les livres concernés (couverture via `normalizeImageUrl`, titre, stock). Le lien `Voir le livre` ouvre `/admin/books?search=<titre>`, selon ce que `Books.jsx` permet déjà. Phrase d'aide : « Analyse des 50 termes les plus cherchés ».
- [ ] Implémenter, lint, Commit.

### Task 12 : Explorateur, fiche terme, CSV, journal

**Files :** Create `admin/src/components/search/ExplorerTab.jsx`, `TermDrawer.jsx`, `RecentSearchesTable.jsx` (repris de l'actuel « Dernières recherches »)

**Exigences :** filtres (texte avec `useDebounce`, avec/sans résultat, statut, connectés seulement). Pagination serveur avec le composant `Pagination` commun. Bouton « Exporter CSV » qui exporte la vue filtrée. Sous-onglet « Journal brut ». `TermDrawer` : panneau à droite (framer-motion, `useScrollLock`), fermé par Échap. Contenu : historique, variantes, clients (liens `/admin/users?login=`), visiteurs anonymes, livres renvoyés aujourd'hui (via `booksApi` avec `search=term`), diagnostic, statut + note éditable, synonyme (ajout/suppression), actions. Le terme ouvert est gardé dans l'URL (`?term=`).
- [ ] Implémenter, lint, Commit.

### Task 13 : Badge du menu

**Files :** Modify `admin/src/components/common/Sidebar.jsx`

**Exigences :** `useQuery(['search-logs','badge'], getBadge, { refetchInterval: 5*60*1000 })`. Pastille rouge à droite du libellé « Recherches » si `count > 0`, affichant `99+` au-delà de 99. Le menu fonctionne normalement si la requête échoue.
- [ ] Implémenter, lint, Commit.

### Task 14 : Vérification de bout en bout

- [ ] `./mvnw -q test` (api) : tout passe.
- [ ] `npm run build` et `npm run lint` (admin et user) : sans erreur.
- [ ] Admin dans le navigateur, sur une API avec données (locale ou de test) : chaque onglet, chaque période, un synonyme créé puis une recherche sur le site qui trouve désormais des livres, « Créer le livre » préremplit le formulaire, le badge se met à jour, le CSV s'ouvre dans Excel avec les accents corrects.
- [ ] Captures d'écran desktop et mobile (375 px).

# 35 — StudioView V3 · Journal de stabilisation du 13 décembre 2026

**État en fin de séance** — La version [653c796](https://github.com/niallscaife0/StudioView/commit/653c7961c141a3285b1baf551ca2413412867e58) est déployée sur la [recette V3](https://studioview-v3.niallscaife0.workers.dev/atelier). La connexion directe par Supabase fonctionne. Le contrôle final de la sculpture privée reste ouvert. La disparition des gels signalés pendant les rotations et les changements de lumière n’est pas démontrée.

Cette fiche prolonge le [retour utilisateur 34](https://github.com/niallscaife0/BUILD/blob/main/StudioView/Realisation/34_RETOUR_UTILISATEUR_V3.2_FLUIDITE.md). Elle distingue les mesures sur un objet synthétique, les tests automatisés et les observations sur le site hébergé.

## 1. Point de départ et périmètre

Le 10 décembre, des pauses de plusieurs secondes ont été signalées pendant la manipulation de la scène. Plusieurs causes étaient possibles, dont le rechargement du modèle, la reconstruction de la scène et la concurrence entre rendu progressif et interaction. Aucune cause unique n’a été établie.

Le 13 décembre, le dépôt local de StudioView a été synchronisé de `6f81cb5` à `518b036` sur `recette/v3`. La recette savait déjà lire Meshopt et réutiliser les ombres pendant les mouvements de caméra. Elle limitait les caches et suspendait le rendu au repos. Les diagnostics du commit `e6e9400` de `develop/v3` ont été repris. Seuls le Worker `studioview-v3` et le projet Supabase `StudioView-V3-recette` sont concernés. La production historique est restée inchangée.

## 2. Journal des décisions, essais et corrections

### Étape 1 — Conserver l’original et alléger l’affichage

[Commit 3de3972](https://github.com/niallscaife0/StudioView/commit/3de39726b25199466c35ef753af553a5ef9a5a4d) · [Recette graphique](https://github.com/niallscaife0/StudioView/actions/runs/49165974728)

1. L’import conserve le GLB source dans le stockage privé. Un worker du navigateur prépare une copie pour l’affichage. La copie ne remplace jamais l’original. Le téléchargement initial porte toujours sur le fichier complet.
2. Meshopt traite les GLB simples sans extensions ni squelette. Les textures de couleur et d’émission compatibles passent en KTX2 UASTC avec niveaux de résolution. Les textures techniques restent intactes. Les dimensions doivent être multiples de quatre, dans la limite de 4 194 304 pixels. L’import direct de GLB KTX2 externes reste exclu.
3. Premier échec sous Chrome, le chargement du module WebAssembly renvoyait du HTML. La configuration Vite a été adaptée pour que l’encodeur retrouve son fichier binaire.
4. Le premier essai bloquait l’affichage environ une seconde. L’encodage a donc été déplacé en arrière-plan à l’import ou à la première ouverture. Un cache en mémoire conserve trois résultats identifiés par SHA-256. Une ouverture pendant un calcul déjà engagé peut encore attendre sa fin. Un rechargement complet vide le cache.
5. Le navigateur reprend l’original si la copie est plus lourde, si le traitement échoue ou si l’encodage dépasse 30 secondes. Une texture illisible dans le GLB original peut encore empêcher son affichage.
6. Un second niveau de détail vise la moitié des triangles au-delà de douze rayons du maillage. Il concerne les maillages simples indexés de 2 000 à 500 000 triangles, sans groupes, enfants ni morphing. Les deux géométries restent en mémoire. La réduction des triangles ne garantit donc pas une baisse de la mémoire GPU.

### Étape 2 — Vérifier l’isolement et fermer les admissions inconnues

[Commit cdfcc8d](https://github.com/niallscaife0/StudioView/commit/cdfcc8da188c4ba876adb2da88aaa840c1db262d) · [Migration SQL](https://github.com/niallscaife0/StudioView/blob/cdfcc8da188c4ba876adb2da88aaa840c1db262d/supabase/migrations/20261213212656_v3_admission_email.sql)

Cloudflare et Supabase attendaient deux adresses différentes. Le client désactivait la création automatique par lien magique, mais le réglage serveur autorisait encore les inscriptions directes. La protection des données a été contrôlée avant de retirer la première connexion.

- Les douze tables applicatives avaient des politiques RLS. Le stockage `media` était privé. Le rôle anonyme ne pouvait pas lire les œuvres. En simulant un compte technique authentifié, la base n’a renvoyé aucune œuvre, aucun fichier applicatif et aucun objet de stockage.
- Après un essai transactionnel annulé, la migration `20261213212656` a été appliquée sur la recette. La liste privée `v3_admission.allowed_emails` reprend les trois comptes confirmés, dont deux comptes de test. L’insertion d’une adresse inconnue a été refusée après migration. Le rôle applicatif ne peut pas consulter cette liste.
- Le contrôle porte sur les créations et changements d’adresse. Supprimer une adresse de la liste ne révoque pas les sessions ouvertes. Pour retirer un accès, bloquer le compte dans Auth et révoquer ses sessions. Pour ajouter une personne, inscrire son adresse normalisée puis créer son compte dans Auth.
- L’audit Supabase a signalé que la protection contre les mots de passe compromis était désactivée. Le parcours utilisateur repose sur les liens par e-mail. Cette alerte reste à examiner pour les comptes techniques.

### Étape 3 — Supprimer la double connexion

Sur la seule application Access « StudioView V3 recette », la première tentative de création de règle a échoué car la priorité 1 était occupée. La règle « V3 - connexion via Supabase uniquement » a été ajoutée en priorité 2 et vérifiée. La règle propriétaire a été conservée.

Cloudflare héberge les fichiers statiques et assure le déploiement. Le public peut charger l’interface et le formulaire. Supabase vérifie l’identité, conserve et renouvelle la session dans le navigateur. Les politiques RLS et le stockage privé limitent les données accessibles. La connexion à l’administration Cloudflare reste indépendante.

La première ouverture a retrouvé la session existante et permis d’afficher le plan de la salle « test ». Plus tard, aucune session du propriétaire n’était active côté serveur. La cause de cette fin de session n’a pas été établie. La continuité après expiration doit encore être vérifiée.

### Étape 4 — Reproduire le défaut sur le site hébergé

[Commit a288bc6](https://github.com/niallscaife0/StudioView/commit/a288bc630d4632bce5972f673c29e81b2e8aabb5) · [Déploiement intermédiaire](https://github.com/niallscaife0/StudioView/actions/runs/49166826655)

Dans la salle « test », le passage de Plan à Salle a produit une erreur de texture sur le modèle de 5 509 608 octets associé à Homme_noeud. Le compteur affichait seulement 20 triangles. La console signalait le blocage de WebAssembly et d’une texture locale blob. Cette observation explique l’échec du chargement lors de cet essai. Elle ne suffit pas à expliquer les gels du 10 décembre.

La politique de sécurité du site autorise désormais WebAssembly, les workers blob et les lectures locales blob. Les connexions Supabase sont limitées au projet de recette. Le serveur local Vite ne reproduisait pas ces restrictions lors des essais initiaux.

### Étape 5 — Faire fonctionner les codecs sous la politique de sécurité hébergée

[Commit 653c796](https://github.com/niallscaife0/StudioView/commit/653c7961c141a3285b1baf551ca2413412867e58) · [Benchmark](https://github.com/niallscaife0/StudioView/blob/653c7961c141a3285b1baf551ca2413412867e58/e2e/playwright/bench.mjs)

Le test avec les en-têtes du site a révélé une seconde incompatibilité. L’encodeur puis le transcodeur Basis construisaient des fonctions JavaScript à l’exécution. La première génération statique omettait des fonctions utilisées uniquement pendant le transcodage. Le générateur exécute désormais aussi une conversion sur un échantillon de 4 × 4 pixels. Les fonctions sont préparées avant l’exécution dans le navigateur. L’autorisation générale `unsafe-eval` reste désactivée.

Le benchmark compile une page isolée et utilise la politique de sécurité de `public/_headers`. En cas de mise à jour de Three, régénérer le transcodeur avec `node scripts/basis-bindings.mjs --transcoder`, puis contrôler le résultat avant déploiement.

## 3. Mesures comparatives

Chrome, sphère texturée synthétique, image de 256 × 256 pixels, dix rendus avec lecture des pixels par point de vue. Les temps ci-dessous viennent du dernier essai avec le bundle compilé.

| Mesure | Original | Copie optimisée |
|---|---:|---:|
| Taille du GLB | 686 588 octets | 263 536 octets |
| Chargement | 12,9 ms | 185,2 ms |
| Triangles à distance 3 | 30 400 | 30 400 |
| Temps moyen à distance 3 | 1,72 ms | 1,37 ms |
| Triangles à distance 16 | 30 400 | 15 200 |
| Temps moyen à distance 16 | 1,36 ms | 1,36 ms |

L’encodage a pris 1 263 ms. Le fichier dérivé est plus petit de 61,6 %. L’écart absolu moyen entre les composantes RVB des images est de 0,131 sur 255 de près et 0,011 de loin. Ces moyennes sur l’image entière peuvent masquer des différences locales. Aucun gain général de cadence ni gain de bande passante initiale n’a été établi.

## 4. Déploiement et preuves

- [Recette finale et déploiement](https://github.com/niallscaife0/StudioView/actions/runs/49167522723) — 112 tests locaux réussis dans 19 fichiers. Contrôles automatisés, tests de visite négatifs, ordinateur et mobile émulé réussis en CI.
- [Tests de publication authentifiés](https://github.com/niallscaife0/StudioView/actions/runs/49167522579) — réussis avec les comptes de recette.
- Le Worker servait la version `df4a9723-2cf3-4df7-93e6-2dc3e6cb7877` à 100 % du trafic V3 à la fin de la séance. Le transcodeur corrigé a été relu sur le site avec une réponse HTTP 200.
- Sur le site hébergé, deux navigateurs sans session aux largeurs 1 350 et 390 pixels ont atteint la connexion Supabase sans écran Cloudflare. Une adresse mal formée a été refusée sans envoi de message. Le rendu privé après le dernier déploiement n’a pas pu être revérifié.

## 5. Reprise du chantier

1. Vérifier la révision active du Worker V3 et ouvrir [l’atelier](https://studioview-v3.niallscaife0.workers.dev/atelier). Se reconnecter par lien Supabase dans le même navigateur si nécessaire. Recharger l’atelier et vérifier que la session est conservée.
2. Ouvrir Espaces, puis « test ». Conserver les paramètres de variante et ajouter `&renderDiagnostics` à l’adresse de la salle. Passer de Plan à Salle. Contrôler la sculpture, sa texture, son orientation et son contact au sol. Ne pas enregistrer de modification de l’œuvre.
3. Revenir à la salle dans la même session pour vérifier la réutilisation de la copie. Relever sur le canvas `sourceBytes`, `displayBytes`, `triangles`, `renderFrames`, `meanSubmitMs`, `geometries` et `textures`. Comparer au même cadrage avec `&originalModels`. Le temps de soumission CPU ne mesure pas directement le temps GPU.
4. Tester séparément rotation de caméra, rotation d’objet et changement de lumière. Mesurer les pauses longues et compter les rechargements du modèle. Comparer les contours, les détails et les reflets à proximité et à distance sur ordinateur et téléphone physique. Vérifier le retour au repos. Documenter les résultats avant de clore la fiche 34.
5. Pour rejouer le contrôle synthétique depuis la racine du dépôt StudioView avec Node 22 et Chrome, exécuter les commandes suivantes.

```sh
npm ci
npm run check
npm install --prefix e2e/playwright --no-package-lock --ignore-scripts --no-audit --no-fund
node e2e/playwright/bench.mjs
```

## 6. Repli en cas d’incident

Pour isoler un défaut graphique, commencer par le mode `originalModels`. Si nécessaire, revenir à une version validée du seul Worker V3 en vérifiant les en-têtes de sécurité. Pour rétablir l’écran Cloudflare, retirer la règle de contournement V3 après vérification de la règle propriétaire. Ne pas retirer le déclencheur d’admission tant que les inscriptions directes restent ouvertes. Un retour de version du Worker ne restaure ni les règles Access ni la base Supabase.

[Documentation technique de la version livrée](https://github.com/niallscaife0/StudioView/blob/653c7961c141a3285b1baf551ca2413412867e58/docs/V3_STABILISATION.md)

# Stabilisation graphique de recette V3, 13 décembre 2026

Le fichier GLB envoyé au stockage reste intact. Le navigateur prépare une copie en tâche de fond à l’import ou à la première ouverture. Les trois derniers résultats restent en mémoire, indexés par SHA-256. Aucun dérivé dans Supabase. Le transfert initial reste celui de l’original. Si le traitement est en cours, une seconde ouverture peut attendre le worker.

Meshopt traite les GLB simples sans extensions ni skin. Les textures de couleur et d’émission compatibles passent en KTX2 UASTC avec mipmaps (dimensions multiples de quatre, maximum 4 194 304 pixels). Retour au fichier source sur erreur, dépassement de 30 secondes ou taille non réduite. Les textures techniques restent intactes. Les imports KTX2 externes restent exclus.

Les maillages simples indexés de 2 000 à 500 000 triangles sans groupes ni morphing peuvent basculer au-delà de douze rayons vers un second niveau visant 50 % des triangles, erreur géométrique maximale demandée 0,002. Les deux géométries utilisent de la mémoire GPU.

## Reproduction

Après npm ci, installer les dépendances avec npm install --prefix e2e/playwright --no-package-lock puis lancer node e2e/playwright/bench.mjs avec Chrome installé. Le test construit une sphère texturée et compare les pixels en WebGL. Mesure ponctuelle à 256 × 256, moyenne sur dix rendus avec lecture des pixels, non représentative des œuvres réelles.

| Distance | Triangles source / dérivé | ms source / dérivé | Erreur absolue moyenne RVB sur 255 |
| --- | --- | --- | --- |
| 3 | 30 400 / 30 400 | 1,33 / 1,22 | 0,131 |
| 16 | 30 400 / 15 200 | 1,04 / 1,17 | 0,011 |

686 588 octets contre 263 536 (−61,6 %). Encodage 988 ms. Chargement initial du dérivé avec transcodage 105 ms contre 11,5 ms pour la source. Aucun gain général de cadence démontré.

Ajouter ?renderDiagnostics à la route de la salle et inspecter dataset du canvas (renderFrames, meanSubmitMs, triangles, geometries, textures, sourceBytes et displayBytes du dernier modèle). Ajouter &originalModels pour comparer sans copie et sans LOD. Le temps de soumission CPU ne mesure pas le temps GPU. Aucune télémétrie transmise.

## Sécurité

Audit de recette uniquement. RLS active, stockage media privé, lecture anonyme de artworks refusée. Les sessions Supabase sont persistées et renouvelées. Le client interdit la création à la demande mais les inscriptions restent ouvertes dans la configuration du serveur au moment de ce contrôle. Fermer les inscriptions avant toute levée de la protection Access. Les adresses du propriétaire Access et du propriétaire de l’œuvre diffèrent.

## Admission de recette après audit

Migration 20261213212656 appliquée au projet tslwqdgpanyocalecnnn. La liste privée v3_admission.allowed_emails reprend les trois comptes confirmés, dont deux comptes techniques. Aucun changement de propriétaire ou de session. Le déclencheur refuse une adresse inconnue à la création ou au changement d’adresse, même lorsque le paramètre Auth autorise les inscriptions. Test transactionnel avec une adresse invalide refusé et annulé. Le rôle authenticated ne peut pas accéder au schéma. Avec une identité technique authentifiée, aucune œuvre, aucun asset et aucun objet media visible.

Pour ajouter une personne, un administrateur doit inscrire son adresse normalisée dans la liste privée puis provisionner son compte Supabase. Retirer une adresse ne révoque pas une session existante. Pour révoquer un accès, bloquer le compte et révoquer ses sessions dans Auth, puis retirer son adresse. Conserver la liste hors du client et du dépôt. La suppression du déclencheur rouvrirait les inscriptions si Auth les autorise encore.

## Hébergement

Le Worker studioview-v3 utilise une politique Access de contournement dédiée à la recette. Le navigateur peut atteindre les fichiers statiques et la connexion sans compte Cloudflare. Supabase assure seul la connexion et les droits sur les données. La politique propriétaire reste disponible pour rétablir le contrôle en retirant la règle de contournement. L’administration Cloudflare reste séparée.

La CSP de recette permet la compilation WebAssembly, les workers blob du transcodeur et la lecture locale des textures blob par le chargeur. Les connexions Supabase sont limitées au projet de recette. Le premier essai hébergé a révélé ces restrictions absentes du serveur Vite.
## Vérification des codecs avec la CSP

Le benchmark construit désormais un bundle isolé en mode production et sert la politique de public/_headers. Les fonctions Embind de Basis sont préparées hors navigateur pour éviter unsafe-eval. À chaque mise à jour de Three, régénérer le transcodeur avec node scripts/basis-bindings.mjs --transcoder et relancer le benchmark. Les fonctions de l’encodeur sont générées par Vite à la compilation. Sur le contrôle final, mêmes tailles, triangles et erreurs RVB que précédemment. Temps proches de 1,72 et 1,37 ms au premier point, 1,36 et 1,36 ms au second. Encodage 1 263 ms. Chargement du dérivé 185 ms contre 13 ms pour la source.

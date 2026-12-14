# Déploiement V3 de recette — distinct de la production

Branche source develop/v3, ou commit validé sur recette/v3. Worker exclusivement studioview-v3. Ne jamais modifier studioview (production).
Pré-requis : accès Cloudflare local Codex déjà vérifié, Node 22, npm ci, Wrangler installé via npx, clé publique/publishable du projet Supabase recette tslwqdgpanyocalecnnn. Ne jamais copier service_role dans Vite.
Variables de build :
- VITE_DATA_MODE=supabase
- VITE_SUPABASE_URL=https://tslwqdgpanyocalecnnn.supabase.co
- VITE_SUPABASE_ANON_KEY : clé publique du projet recette
- VITE_STORAGE_BUCKET=media
- VITE_ENABLE_SHARING=true (V3.3, visites privées par archive)
Build npm run check ; vérifier que dist existe et que wrangler.jsonc indique studioview-v3. Déployer npx wrangler deploy --config wrangler.jsonc seulement après vérification de la cible. Relever URL réelle retournée.
Configurer Auth recette : redirections exactes vers URL recette /atelier et /login selon flux, comptes de test autorisés uniquement ; vérifier accès anonyme et politique Cloudflare Access. Ne pas modifier Auth production.
Recette manuelle : connexion, création oeuvre, import photo/GLB, salle, présentation, quatre vues, variantes, archive, collection, téléphone physique. Vérifier session isolée de production.
Partage : rester désactivé jusqu'à vérification serveur sur deux comptes, jeton valide/invalide/expiré/révoqué, média hors archive, limitation débit et absence de fuite. Le QR doit être généré localement, jamais par un service externe recevant le jeton.
Rollback : revenir à une version précédente du seul Worker studioview-v3 ; aucune opération sur studioview.

Recette CI actuelle : https://github.com/niallscaife0/StudioView/actions/runs/48609739540 . Attendre son résultat avant déploiement d'une version validée.

## Automatisation GitHub
Job deploy-recipe après checks et les deux profils Playwright, uniquement recette/v3 et variable dépôt V3_DEPLOY_ENABLED=true. Créer environnement studioview-v3-recette, limiter branches à recette/v3, configurer secret CLOUDFLARE_API_TOKEN et variables CLOUDFLARE_ACCOUNT_ID et V3_SUPABASE_PUBLIC_KEY dans l'environnement. Activer la variable dépôt seulement après contrôle des droits et de la cible. La clé publique doit appartenir au projet recette; un JWT legacy doit avoir role anon et ref recette. Les clés publishable doivent être vérifiées manuellement. La création d’un lien reste une action explicite du propriétaire. Le token Cloudflare doit être limité au compte concerné; les permissions Worker peuvent couvrir plusieurs workers de ce compte, donc ne pas considérer le nom forcé comme une isolation IAM. Ne jamais donner un token global. Déploiement non activé à ce stade.

## Protection contre les déploiements obsolètes
Le job de déploiement vérifie immédiatement avant Wrangler que le commit testé est toujours en tête de recette/v3. Un ancien run en attente ne doit pas écraser une recette plus récente. Ce garde-fou ne constitue pas un verrou transactionnel sur les changements de branche pendant l'appel réseau. Le déploiement reste conditionné à V3_DEPLOY_ENABLED et le partage reste désactivé.

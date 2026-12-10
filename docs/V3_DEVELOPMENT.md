# StudioView V3 — premier incrément WP01
Branche develop/v3 uniquement. Wrangler cible studioview-v3 ; aucun déploiement effectué.
Le module spatialV3.ts définit un contrat indépendant, une conversion V2 non destructive et les modes de consultation. Les six tests Vitest sont ajoutés, pas encore exécutés.
Ce contrat n'est pas encore raccordé à l'interface, aux repositories ni au SQL. Il ne rend pas les nouvelles fonctions disponibles.
Avant déploiement : configurer un Worker séparé avec VITE_SUPABASE_URL=https://tslwqdgpanyocalecnnn.supabase.co et la clé publique de recette ; vérifier Cloudflare et ne jamais utiliser les identifiants production. Ne pas rejouer les migrations historiques.
Prochaine étape : migration additive et adaptateurs cohérents, exécuter npm ci puis npm run check ; vérifier les tests SQL et navigateur.

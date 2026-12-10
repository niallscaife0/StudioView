# Validation automatisée V3

- v3-check.yml : push develop/v3 et déclenchement manuel, lint/typecheck/unitaires/build ; ancienne exécution rapide annulée lors d'un nouveau push.
- v3-acceptance.yml : recette complète par promotion explicite du commit vers recette/v3 (ou manuellement sur develop/v3 si dispatch disponible), compilation unique puis deux jobs Chromium indépendants, desktop et mobile-emulated en parallèle, fail-fast false. Aucune annulation de recette par un nouveau commit. Les deux jobs utilisent le même dist du commit sélectionné. Les traces restent sept jours.
- La branche recette/v3 pointe vers le commit à valider. La faire avancer sans force à chaque fin de lot. Pas de déploiement lié à cette branche. Le workflow est déclenché par push sur recette/v3, sans dépendance au dispatch depuis main. Ne pas modifier main.
- Mode local uniquement, aucun secret, aucun déploiement. Mobile émulé ne remplace pas un téléphone réel. Runner isolé Playwright, lockfile à générer.
- Local : VITE_DATA_MODE=local npm run build (adapter syntaxe shell), npm install --prefix e2e/playwright, npx --prefix e2e/playwright playwright install chromium, npm --prefix e2e/playwright test.

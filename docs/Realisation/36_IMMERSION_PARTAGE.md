# 36 — StudioView V3.3 · Immersion et partage privé

14 décembre 2026 · [Recette](https://studioview-v3.niallscaife0.workers.dev/) · [Journal précédent](35_STABILISATION_V3.md)

## Présenter un accrochage

Dans Espaces, ouvrir un accrochage puis choisir Salle ou Orbitale. Utiliser le bouton d’agrandissement en haut à droite. Dans cette vue, le bouton Salle ou Orbitale change de caméra sans quitter le plein écran. Les positions des deux caméras restent en mémoire. Utiliser Quitter ou Échap pour retrouver les outils de travail. Le plan et l’élévation conservent leur affichage habituel.

Le lecteur commun conserve le même canvas au changement de taille. Quand le navigateur refuse le plein écran natif, la vue occupe la fenêtre disponible. Les barres système peuvent alors rester visibles. Sur écran tactile, les commandes de déplacement restent accessibles. Le premier essai sous Chrome a révélé que Recadrer pouvait recouvrir Quitter lors du passage en orbite. Le positionnement des commandes tient compte de l’insertion du canvas entre les deux groupes.

## Inviter à visiter

1. Enregistrer et archiver la proposition voulue. Vérifier les œuvres placées et les titres visibles.
2. Ouvrir [Archives](https://studioview-v3.niallscaife0.workers.dev/archives), sélectionner la proposition et choisir **Partager cette archive**. On peut aussi passer par [Partages](https://studioview-v3.niallscaife0.workers.dev/partages).
3. Choisir 24 heures, 7 jours par défaut, 30 jours ou sans expiration. Créer le lien privé.
4. Copier le lien, préparer un e-mail, utiliser le menu de partage du système si disponible ou montrer le QR code. Le bouton de téléchargement enregistre un SVG pour impression. Aucun message ne part automatiquement.
5. Conserver le lien ou le QR avant de quitter la page. Pour le renvoyer en cas de perte, créer un nouvel accès et révoquer le précédent.
6. Dans Partages, choisir Révoquer puis confirmer. Tester l’ancien lien dans une nouvelle fenêtre.

Le visiteur accède à une archive en lecture seule, sans compte, via la route /visite. Le lien et le QR donnent le même droit. Toute personne qui les reçoit peut les retransmettre. La lecture exige le transfert des médias présentés, y compris les GLB originaux. Une personne peut en garder une copie. Révoquer bloque les demandes suivantes et ne retire pas les données déjà reçues. Aucune œuvre du propriétaire n’est publiée automatiquement.

## Mise en œuvre et contrôles

Le paramètre VITE_ENABLE_SHARING est activé pour le déploiement de recette. La version locale par défaut reste sans partage. Le QR est généré localement. Le jeton est transmis dans le fragment du lien puis envoyé au service de visite dans le corps de la requête. Seule son empreinte est conservée en base. Les tables et le stockage restent privés.

Le test de salle vérifie le changement de vue et les sorties par bouton et clavier. Après déploiement, le job hosted-visit vérifie dans deux profils Chromium le parcours visiteur avec une archive temporaire, puis le refus du lien révoqué. Les contrôles API couvrent aussi expiration, média extérieur à l’archive, accès entre comptes et absence des notes de travail. Les résultats se consultent dans [GitHub Actions](https://github.com/niallscaife0/StudioView/actions/workflows/v3-acceptance.yml?query=branch%3Arecette%2Fv3).

En cas de retrait de la fonctionnalité, révoquer les accès concernés côté serveur. Désactiver le paramètre du client seul ne révoque pas les jetons existants. Pour revenir à la version précédente du rendu, utiliser uniquement les versions du Worker studioview-v3.

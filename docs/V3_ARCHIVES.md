# Archives spatiales V3 — premier contrat

Une archive fige les métadonnées de la présentation, variante, salle, œuvres, éclairage, placements et points de vue pertinents. Les références implicites aux médias sont résolues en identifiants explicites ; aucun Blob n'est copié. Le contrat refuse les médias manquants.

Ce premier incrément est un module pur, pas encore une archive persistée ni une interface. Avant d'exposer la fonction à l'utilisateur : ajouter stockage local et SQL, références protégées contre suppression et remplacement des fichiers, contrôle de propriété, capture cohérente de l'état enregistré, lecture seule et tests d'intégration. Une archive ne doit pas être publiée tant que ces garanties ne sont pas établies.
# Site « Calories et macros »

Site statique (HTML/CSS/JS sans dépendance) publié avec GitHub Pages depuis la branche `main`, dossier racine.
Public : élèves, amis et collègues du propriétaire. Langue : français, tutoiement. Le propriétaire n'est pas développeur :
lui répondre simplement, sans jargon. Né le 07/12/2026 de la page « Calories » du site CAP Cuisine (retirée de ce site-là).

## Structure

- `index.html` + `calories.js` : recherche d'aliments, repas/recette par portion, besoin par jour, carnet de la semaine,
  sauvegarde/récupération dans un fichier .json (pour changer d'appareil).
- Besoin : métabolisme de base par la formule de Black et al. (dès 18 ans) ou Schofield (10 à 17 ans) × niveau d'activité.
- `calories-data.js` : généré depuis la table **Ciqual 2025 de l'Anses** (licence Etalab 2.0 : citer la source sur la page)
  par `python3 -I outils/convertir_ciqual.py <fichier .xlsx> calories-data.js`. Fichier .xlsx sur
  entrepot.recherche.data.gouv.fr (doi:10.57745/RDMHWY).
- `localStorage` (toujours dans un try/catch) : carnet (`calories-carnet`), historique daté du besoin
  (`calories-besoin-historique`, le poids peut changer dans l'année), profil (`calories-besoin-profil`).
  Au premier passage, les anciennes clés `cap-cuisine-*` (même adresse github.io) sont reprises.
- Rien n'est envoyé à un serveur : garder ce principe (données personnelles, souvent de mineurs).

## Points d'attention

- Après toute modification : `python3 -I outils/maj_version.py` avant le commit (cache des téléphones).
- Commits : configuration git anonyme (`users.noreply.github.com`), jamais l'adresse Gmail du propriétaire.
- Ne pas mentionner la MFR. Garder `<meta name="robots" content="noindex, nofollow">`.
- Une version synchronisée (page Claude, pour le propriétaire seul) existe à part, sur claude.ai.

## Version synchronisée (page Claude)

`page-claude/` : sources de la page publiée sur claude.ai (artefact « Calories et macros », slug
5060adf1-1c71-4e8e-922d-001289b78c29), pour le propriétaire seul. Même calcul, mais le carnet et le besoin sont gardés
dans la capacité `db` (espace privé `data/users/<id>/` : document `profil`, un document `s-<lundi>` par semaine).
Dans une page Claude, `confirm()`, `print()` et les téléchargements sont bloqués : confirmation par double appui.
Pour republier : copier le dossier dans le scratchpad puis `publish_files` (le client refuse les chemins hors du dossier de travail).

# Règle C2 — Grilles EXPERT longues et difficiles vers ULTIME (décembre 2026)

Statut : **validée le 31 décembre 2026**. Source : point C2 de `docs/fiche-calibrage-2026-12.md`, et constats du rapport C3 (`rapport-c3-2026-12.md`).

Version publique : seulement des chiffres agrégés, sans ressenti ni donnée de partie par grille. La version complète reste en local, dans `rapports-locaux/`.

## Le problème

Le niveau dépend d'abord des techniques. Une grille EXPERT n'utilise aucune technique des groupes C et D, alors qu'ULTIME en exige au moins 3 du groupe D : avec les règles d'origine, une grille EXPERT ne peut jamais devenir ULTIME. Il fallait donc une règle complémentaire.

## La règle « parcours long »

> Une grille qui remplit toutes les conditions d'EXPERT et dont la résolution compte **au moins 4 étapes de règle des 45 portant sur plusieurs lignes ou sur plusieurs colonnes à la fois** est classée **ULTIME, famille « Long »**.

- **Étape concernée** : une étape du groupe B « Innies/outies » ou « Comparaison innies/outies », dont la zone couvre au moins deux lignes ou au moins deux colonnes (par exemple « lignes 2 à 4 »). Une zone d'un seul bloc, d'une seule ligne ou d'une seule colonne ne compte pas.
- **Conditions d'EXPERT** : techniques, score (240 à 600, maximum laissé à 600), forme des cages et règle du goulot isolé.
- **Ce qui ne s'applique pas à ces grilles** : les conditions de techniques et de score d'ULTIME (score minimal 970), sa règle du goulot et ses contraintes de forme des cages. Sans cela, elles seraient écartées au lieu d'être reclassées.
- **Le seuil (4) est un paramètre** de `engine/difficulty.config.json`.
- **Aucun poids n'est modifié**, et les scores ne changent pas.
- **Famille « Long »** : à l'intérieur d'ULTIME, ces grilles forment une famille à part. Le joueur choisit Classique, Long ou Mélange à l'ouverture d'ULTIME, et la bibliothèque filtre par famille (cahier des charges, sections 5.2, 8.1 et 8.2).
- **Affichage** : une grille reclassée garde son identifiant (EXP-n) et s'affiche « Ultime (ex-Expert #n) ».
- **À revérifier** : le seuil, après 10 grilles « Long » terminées.

## Vérification sur les grilles jouées

| Groupe | Étapes de règle des 45 sur plusieurs lignes ou colonnes | Classement avec la règle |
|---|---|---|
| Les 3 grilles EXPERT signalées trop dures | 4, 4, 4 | **ULTIME Long** (toutes les 3) |
| Les 7 autres grilles EXPERT terminées | 0 à 3 | **EXPERT** (aucune ne bouge) |

## Effet sur les 300 grilles EXPERT

| Seuil | Grilles déplacées | Signalées trop dures déplacées | Autres grilles terminées déplacées |
|---|---|---|---|
| 3 | 101 | 3 / 3 | 1 / 7 |
| **4 (retenu)** | **73** | **3 / 3** | **0 / 7** |
| 5 | 51 | 0 / 3 | 0 / 7 |
| 6 | 32 | 0 / 3 | 0 / 7 |

Avec le seuil 4 :

- **73 grilles EXPERT sur 300 (24 %) passent en ULTIME Long.** EXPERT garde 227 grilles. Aucune n'est écartée.
- Leurs scores vont de 279 à 575 (médiane 424), contre une médiane de 341 pour l'ensemble d'EXPERT.
- Sur les 28 grilles EXPERT au score supérieur à 450, 26 partent. Les 2 qui restent n'ont que 1 et 2 étapes de ce type.
- Le seuil est fragile : 4 est le seul qui sépare les grilles jouées, sur 10 grilles seulement. D'où la nouvelle vérification après 10 grilles « Long » terminées.

## Rapport de changement (critère CR-C2)

Grilles reclassées d'EXPERT en ULTIME Long, identifiants inchangés : EXP-0003, 0012, 0021, 0026, 0029, 0032, 0033, 0034, 0036, 0037, 0039, 0047, 0050, 0057, 0061, 0063, 0064, 0068, 0071, 0073, 0077, 0080, 0085, 0086, 0093, 0094, 0096, 0101, 0109, 0113, 0118, 0126, 0130, 0140, 0142, 0150, 0155, 0160, 0163, 0169, 0173, 0177, 0182, 0184, 0196, 0199, 0200, 0201, 0208, 0211, 0213, 0216, 0219, 0223, 0225, 0227, 0230, 0239, 0245, 0250, 0253, 0260, 0261, 0265, 0272, 0279, 0283, 0284, 0285, 0286, 0291, 0293, 0297.

## Données du joueur

- L'historique reste intact : une partie jouée en EXPERT reste comptée en EXPERT.
- Une partie en cours sur une grille reclassée est conservée (critère CR-C5).

# Fiche — Calibrage de la difficulté (bloc 3)

Statut : à intégrer par Claude Code après validation
Données : export de sauvegarde du 29/12/2026, 71 parties jouées (50 terminées, 21 perdues, 1 abandonnée), 10 grilles terminées par niveau.
L'export lui-même reste dans `sauvegardes/` (exclu du dépôt).

---

## 1. Constats

| Niveau | Temps médian réel | Temps cible | Écart | Parties perdues | Ressenti (sur 10) | Grilles restantes |
|---|---|---|---|---|---|---|
| HARD | 16 min | 20–25 min | trop rapide | 0 / 10 | 8 bon, 2 trop facile | 290 |
| EXPERT | 34 min (20 à 105) | ~30 min | correct en médiane, très dispersé | 5 / 15 | 6 bon, 3 trop dur, 1 trop facile | 285 |
| DIABOLIQUE | 45 min | ~40 min | correct | 5 / 15 | 7 bon, 2 trop facile, 1 trop dur | 186 |
| EXTRÊME | 53 min | 50–60 min | correct en médiane, ressenti partagé | 4 / 14 | 3 bon, 3 trop dur, 3 trop facile | 86 |
| ULTIME | 54 min | 60–90 min | plus court que la cible, mais **jugé adapté par le joueur** (démarrages longs, puis enchaînement) | 7 / 17 | 6 bon, 3 trop facile, 1 trop dur | **13** |

Observations complémentaires :

- **Ordre des niveaux** : respecté (16 < 34 < 45 < 53 < 54 min). ULTIME est proche d'EXTRÊME en temps, mais le joueur en est satisfait.
- **Le score prédit mal le temps à l'intérieur d'un niveau.** Corrélation score/temps sur les 50 parties terminées : 0,5 (sur le logarithme du score), portée surtout par l'écart entre niveaux. Exemples :
  - EXT-0050 : score 1177 (le plus élevé des EXTRÊME joués), 25 min, « trop facile » ;
  - EXP-0285 : score 303 (médiane basse d'EXPERT), 71 min, « trop dur » ;
  - EXP-0225 : score 492, 105 min, « trop dur ».
- **Les fourchettes de score se chevauchent** entre niveaux voisins : EXPERT 240–600 / DIABOLIQUE 450–1000 / EXTRÊME 520–1200 / ULTIME ≥ 970.
- **Parties perdues (3 erreurs)** : 21 sur 71 (30 %), 41 % en ULTIME. Selon le joueur, une partie de ces erreurs vient de la saisie, pas de la difficulté (voir § 4).

Limite : 10 parties par niveau suffisent pour comparer les médianes, pas pour régler finement le score à l'intérieur d'un niveau.

## 2. Règles à appliquer

### C1 — ULTIME : garder la difficulté actuelle et reconstituer le stock
- Le joueur juge ULTIME adapté : ne pas modifier ses conditions de techniques.
- Temps cible révisé : 50–70 min (au lieu de 60–90).
- Générer au moins 30 nouvelles grilles ULTIME selon les conditions actuelles (il n'en reste que 13 jamais jouées).

### C2 — EXPERT : les grilles longues et difficiles doivent aller en ULTIME
- Objectif du joueur : **aucune grille longue et difficile en EXPERT ; elles doivent être en ULTIME.**
- Abaisser le score maximal d'EXPERT de 600 à ≈ 450 (90e centile actuel : 448).
- Pour chaque grille EXPERT au-delà de ce seuil, proposer un reclassement en s'appuyant sur le rapport C3.
- Point de vigilance à traiter explicitement : aujourd'hui, le niveau dépend d'abord des techniques. Une grille EXPERT n'utilise aucune technique des groupes C et D, alors qu'ULTIME en exige au moins 3 du groupe D : elle ne peut donc pas devenir ULTIME avec les règles actuelles. Claude Code doit proposer une règle complémentaire (par exemple un classement qui tient aussi compte du score, de la longueur ou du nombre de passages difficiles), la soumettre au joueur, puis l'appliquer.
- Les grilles retirées d'EXPERT sont reclassées ou écartées, jamais supprimées de l'historique.

### C3 — Analyser les grilles mal classées avant de toucher aux poids
Produire la trace complète et un tableau comparatif (techniques utilisées, nombre d'étapes par groupe, points d'entrée, longueur de la plus longue suite d'étapes difficiles) pour :
- trop dures : EXP-0225, EXP-0094, EXP-0285, EXT-0006, EXT-0075, EXT-0074, ULT-0025, DIA-0122 ;
- trop faciles : EXT-0050, EXT-0094, EXT-0041, ULT-0007, ULT-0014, ULT-0020, DIA-0119, DIA-0109.

Hypothèse à vérifier : le score additionne toutes les étapes, si bien que de nombreuses étapes faciles le gonflent, tandis que les passages difficiles enchaînés sans répit (le vrai « mur » ressenti) pèsent peu. Piste conforme à la règle R4 de la fiche solveur : pondérer davantage les étapes du palier le plus élevé et les enchaînements difficiles, et moins les singles.

### C4 — HARD : ne pas modifier les grilles
Le ressenti est bon (8/10) et le stock important (290 grilles). Ajuster seulement le temps cible : 15–20 min.

### C5 — Ne pas modifier DIABOLIQUE ni EXTRÊME avant C3
Leurs médianes sont dans la cible ; seul l'éventuel nouveau calcul du score (C3) peut les faire évoluer.

## 3. Critères de recette

| Id | Critère |
|---|---|
| CR-C1 | Rapport de C3 livré à l'utilisateur avant toute modification des poids. |
| CR-C2 | Après régénération : aucune grille de la banque ne change de niveau sans être listée dans un rapport. |
| CR-C3 | Stock ULTIME ≥ 30 grilles non jouées. |
| CR-C4 | Nouveau test joueur (10 grilles terminées en EXPERT et en ULTIME) : au plus 1 grille EXPERT au-delà de 60 min, ressenti « trop dur » rare en EXPERT, ULTIME toujours jugé adapté. |
| CR-C5 | La progression du joueur (historique, parties en cours) est conservée : les identifiants des grilles existantes ne changent pas. |

## 4. Hors périmètre : erreurs de saisie

Causes d'erreurs signalées par le joueur :
1. frappe trop rapide : bon chiffre en tête, mauvaise touche ;
2. confusion avec la calculatrice : le joueur croit la calculatrice ouverte et tape des chiffres qui s'inscrivent dans la grille ;
3. vraies erreurs de calcul ou d'inattention.

Les causes 1 et 2 relèvent de l'ergonomie : voir `docs/evolutions-2026-12-31.md` (E6, E7).
Les rares cas de « 50/50 » entre deux chiffres sont acceptés par le joueur : aucune action.

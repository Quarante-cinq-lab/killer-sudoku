# Fiche — Calibrage de la difficulté (bloc 3)

Version publique : elle ne contient ni temps de jeu, ni ressenti, ni aucune donnée de partie. La version complète (constats chiffrés tirés de l'export de sauvegarde du joueur) reste sur l'ordinateur du joueur, dans `rapports-locaux/`, dossier exclu du dépôt, comme l'export lui-même (`sauvegardes/`).

---

## 1. Constats

Les constats chiffrés (temps, ressentis, parties) viennent d'un test du joueur sur 10 grilles par niveau. Ils sont dans la version complète, hors dépôt, et ont conduit aux règles ci-dessous.

Constats sur le moteur, sans donnée de partie : le score prédit mal la difficulté à l'intérieur d'un niveau, et les fourchettes de score de niveaux voisins se chevauchent (EXPERT 240–600, DIABOLIQUE 450–1000, EXTRÊME 520–1200, ULTIME ≥ 970).

Limite : 10 grilles par niveau suffisent pour comparer les niveaux, pas pour régler finement le score à l'intérieur d'un niveau.

## 2. Règles à appliquer

### C1 — ULTIME : garder la difficulté actuelle et reconstituer le stock
- Ne pas modifier les conditions de techniques d'ULTIME.
- Temps cible révisé : 50–70 min (au lieu de 60–90).
- Générer au moins 30 nouvelles grilles ULTIME selon les conditions actuelles.

### C2 — EXPERT : les grilles longues et difficiles doivent aller en ULTIME
- Objectif du joueur : aucune grille longue et difficile en EXPERT ; elles doivent être en ULTIME.
- Point de vigilance : le niveau dépend d'abord des techniques. Une grille EXPERT n'utilise aucune technique des groupes C et D, alors qu'ULTIME en exige au moins 3 du groupe D : il faut une règle complémentaire, soumise au joueur avant d'être appliquée.
- Les grilles retirées d'EXPERT sont reclassées ou écartées, jamais supprimées de l'historique.
- Décision du 31 décembre 2026 : voir `docs/calibrage/proposition-c2-2026-12.md`.

### C3 — Analyser les grilles mal classées avant de toucher aux poids
- Produire la trace complète et un tableau comparatif (techniques utilisées, nombre d'étapes par groupe, points d'entrée, longueur de la plus longue suite d'étapes difficiles) pour les grilles signalées par le joueur.
- Hypothèse à vérifier : le score additionne toutes les étapes, si bien que de nombreuses étapes faciles le gonflent, tandis que les passages difficiles enchaînés sans répit (le vrai « mur ») pèsent peu. Piste conforme à la règle R4 de la fiche solveur : pondérer davantage les étapes du palier le plus élevé et les enchaînements difficiles, et moins les singles.
- Résultat : `docs/calibrage/rapport-c3-2026-12.md`.

### C4 — HARD : ne pas modifier les grilles
Ajuster seulement le temps cible : 15–20 min.

### C5 — Ne pas modifier DIABOLIQUE ni EXTRÊME avant C3
Seul l'éventuel nouveau calcul du score (C3) peut les faire évoluer.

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

Les causes 1 et 2 relèvent de l'ergonomie : voir `docs/evolutions-2026-12-31.md` (E6, E7, réalisées).
Les rares cas de « 50/50 » entre deux chiffres sont acceptés par le joueur : aucune action.

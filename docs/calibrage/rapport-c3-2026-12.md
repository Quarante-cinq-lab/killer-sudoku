# Rapport C3 — Grilles mal classées (calibrage, décembre 2026)

Réponse au point C3 de `docs/fiche-calibrage-2026-12.md`. Aucun poids ni aucune grille de la banque n'a été modifié.

Version publique : seulement des conclusions et des chiffres agrégés, sans temps de jeu, sans ressenti ni donnée de partie par grille. La version complète (tableau par grille, temps, traces) reste sur l'ordinateur du joueur, dans `rapports-locaux/`, dossier exclu du dépôt. Pour la refaire : `npx tsx scripts/c3-report.ts sauvegardes/<export>.json` (la liste des grilles signalées se trouve dans `rapports-locaux/c3-grilles.json`).

## En bref

1. **L'hypothèse de la fiche n'est confirmée qu'à moitié.** Les passages difficiles enchaînés allongent bien les parties en EXPERT et en DIABOLIQUE. En EXTRÊME et en ULTIME, c'est l'inverse. Donner plus de poids aux étapes difficiles pour toutes les grilles rendrait donc le classement de ces deux niveaux plus mauvais.
2. **Les étapes faciles ne « gonflent » pas le score à tort.** À niveau égal, plus une grille en demande, plus elle est longue : elles mesurent la quantité de travail.
3. **EXPERT : un signal net, la règle des 45 appliquée à plusieurs lignes ou colonnes à la fois.** Elle sépare les grilles EXPERT signalées trop dures des autres grilles EXPERT jouées. Le score seul ne les sépare pas.
4. **Décision : ne pas toucher aux poids.** Le point C2 s'appuie sur le signal de la règle des 45 (voir `proposition-c2-2026-12.md`).

## Méthode

- Pour chaque grille, le solveur logique actuel (moteur 0.4.0) refait la résolution. Les scores obtenus sont identiques à ceux de la banque.
- Données : 10 grilles terminées par niveau, avec le temps de leur première partie terminée, et 16 grilles signalées par le joueur (8 trop dures, 8 trop faciles).
- **Étape difficile** : une étape des groupes B, C ou D.
- **Suite difficile** : des étapes difficiles consécutives. Le solveur revient toujours au groupe A dès qu'il le peut ; une suite de 6 étapes difficiles signifie donc 6 déductions difficiles d'affilée, sans aucune déduction facile possible entre elles. C'est le « mur » de la fiche.
- **Corrélation** : un nombre entre −1 et +1 qui dit si deux mesures varient ensemble. +1 : quand l'une augmente, l'autre aussi, toujours. 0 : aucun lien. −1 : elles varient en sens inverse.
  - Avec 10 grilles par niveau, une corrélation n'est fiable qu'au-delà de ±0,6 environ.
  - Elle est calculée sur le logarithme du temps, pour qu'une partie très longue ne pèse pas à elle seule autant que toutes les autres.

## 1. L'hypothèse de la fiche

L'hypothèse de la fiche : le score additionne toutes les étapes, si bien que de nombreuses étapes faciles le gonflent, tandis que les passages difficiles enchaînés (le vrai « mur ») pèsent peu.

Corrélation de chaque mesure avec le temps, niveau par niveau. En gras, les valeurs fiables (au-delà de ±0,6).

| Mesure | Expert | Diabolique | Extrême | Ultime |
|---|---|---|---|---|
| Score actuel | 0,55 | **0,71** | **−0,61** | −0,35 |
| Points des étapes faciles (A) | 0,25 | **0,74** | 0,59 | **0,69** |
| Points des étapes difficiles (B+C+D) | 0,56 | 0,58 | **−0,64** | −0,44 |
| Plus longue suite difficile (points) | 0,53 | **0,86** | **−0,79** | −0,40 |
| Règle des 45 sur plusieurs lignes ou colonnes | **0,77** | **0,73** | −0,25 | −0,19 |

En HARD, aucune mesure ne prédit le temps : toutes les grilles n'utilisent que le groupe A.

**Ce que cela montre**

- **Étapes faciles** : elles ne faussent pas le score. Partout, plus il y en a, plus la grille est longue. Leur retirer du poids ferait perdre une information utile.
- **EXPERT et DIABOLIQUE** : l'hypothèse se vérifie. Les passages difficiles enchaînés et la règle des 45 sur de grandes zones vont avec des parties longues.
- **EXTRÊME et ULTIME** : c'est l'inverse.
  - En EXTRÊME, les grilles qui n'ont qu'une seule étape du groupe D ont toutes été plus longues que celles qui en ont deux.
  - Explication possible, à confirmer : quand le solveur a besoin de plusieurs longues chaînes (AIC, ALS), le joueur trouve peut-être un autre chemin, par exemple un raisonnement de cages que le solveur ne connaît pas. Les grilles longues sont alors celles qui demandent beaucoup de règle des 45 « ordinaire », sans raccourci.

**Conséquence** : la piste de la fiche (plus de poids pour le palier le plus élevé et pour les enchaînements difficiles, moins pour les singles) améliorerait peut-être EXPERT et DIABOLIQUE, mais aggraverait EXTRÊME et ULTIME.

## 2. Constats sur les grilles signalées

- **EXPERT trop dures** :
  - aucune technique des groupes C et D, seulement des innies/outies (B) ;
  - chacune compte 4 étapes de règle des 45 sur plusieurs lignes ou colonnes (par exemple « lignes 2 à 4, 5 cases = 10 »), contre 0 à 3 pour les autres grilles EXPERT jouées ;
  - tous ces raisonnements valent aujourd'hui 10 points, qu'ils portent sur une seule unité ou sur trois lignes à la fois ;
  - peu de points d'entrée et presque aucune case posée avant la première étape difficile ;
  - abaisser le score maximal d'EXPERT à 450, comme le prévoyait la fiche, n'en retirerait qu'une sur trois.
- **DIABOLIQUE** :
  - une grille signalée trop facile est presque une grille HARD : 56 cases sont posées avant la première étape difficile, et ses 3 étapes du groupe C arrivent tout à la fin ;
  - c'est un « goulot » que la règle actuelle (section 5.3) ne détecte pas.
- **EXTRÊME** : les grilles signalées trop dures ont une seule étape D et un long travail de règle des 45 ; celles signalées trop faciles ont deux étapes D et les scores les plus élevés du niveau.
- **ULTIME** : aucune mesure ne départage les grilles signalées de façon fiable.

## 3. Recommandations

1. **Ne pas modifier les poids globalement** (décidé).
2. **C2** : s'appuyer sur la règle des 45 sur plusieurs lignes ou colonnes (décidé, voir `proposition-c2-2026-12.md`).
3. **Plus tard, à confirmer avec plus de parties** :
   - distinguer la règle des 45 sur une seule unité de celle sur plusieurs lignes ou colonnes, qui valent aujourd'hui les mêmes points ;
   - renforcer la règle du goulot isolé, pour écarter les grilles dont toutes les étapes difficiles arrivent à la fin ;
   - en EXTRÊME, suivre le nombre d'étapes D (une seule semble rendre la grille plus longue, pas plus courte).

## Limites

- Un seul joueur, 10 grilles par niveau, une seule partie par grille.
- Le chemin du solveur n'est pas forcément celui du joueur : quand une grille admet plusieurs chemins, le solveur choisit toujours la technique la plus simple de son catalogue, alors que le joueur peut en connaître d'autres.
- Les seuils indiqués décrivent les grilles jouées. Ils ne sont pas encore des règles validées.

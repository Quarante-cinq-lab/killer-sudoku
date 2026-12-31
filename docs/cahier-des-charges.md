# Cahier des charges – Application Killer Sudoku iPad

Version du 11 novembre 2026

## 1. Contexte et objectifs

L'application est un jeu de killer sudoku personnel, pour un seul joueur, sur iPad Air 5. Elle se concentre sur les niveaux difficiles, propose une bibliothèque de grilles rejouables et un stock de grilles qui ne s'épuise pas.

- **Utilisateur** : un seul joueur confirmé, qui a terminé toutes les grilles de l'application de référence *Killer Sudoku!* (Sarah Pierce), y compris les niveaux HARD, EXTRA HARD, IMPOSSIBLE et BONUS.
- **Objectif 1** : proposer des grilles du niveau HARD au niveau ULTIME, toutes à solution unique et sans chiffre donné au départ.
- **Objectif 2** : retrouver l'ergonomie de l'application de référence (double clavier chiffres/notes, fenêtre des combinaisons, calculatrice).
- **Objectif 3** : corriger ses deux défauts principaux : impossible de rejouer une grille terminée, et stock de grilles limité.
- **Contraintes** : aucune publicité, aucun compte, aucun achat, aucune donnée envoyée sur Internet.

Ce document est destiné à Claude Code, qui doit le suivre étape par étape (voir section 13).

## 2. Périmètre

La V1 livre un killer sudoku complet. Le mode Enquête, inspiré du Murdoku, arrive en V2, une fois la V1 stabilisée.

| Lot | Contenu |
| --- | --- |
| V1 | Moteur de résolution et de notation, générateur et banque de grilles, écran de jeu, outils killer, aides désactivables, bibliothèque rejouable, statistiques, application installée sur l'iPad |
| V2 | Mode Enquête (section 11) |
| Hors périmètre | Sudoku classique et autres variantes, multijoueur, synchronisation en ligne, publication sur l'App Store, optimisation pour iPhone |

## 3. Plateforme et architecture technique

L'application est une application web installable (PWA). On l'ajoute à l'écran d'accueil de l'iPad depuis Safari ; elle s'ouvre alors en plein écran et fonctionne entièrement hors ligne.

| Élément | Choix |
| --- | --- |
| Langage | TypeScript en mode strict |
| Outillage | Vite + vite-plugin-pwa (manifeste et service worker) |
| Interface | React |
| Rendu de la grille | SVG, pour un affichage net à toutes les tailles et un style facile à ajuster |
| Stockage local | IndexedDB (bibliothèque idb ou Dexie) |
| Calculs lourds | Web Worker, pour que l'interface reste fluide |
| Tests | Vitest |
| Hébergement | GitHub Pages (gratuit, en HTTPS, ce qui est obligatoire pour une PWA) |

**Organisation du dépôt**

- `engine/` : moteur commun (modèle de grille, solveur exact, solveur logique, notation, générateur), sans dépendance à l'interface.
- `app/` : la PWA.
- `scripts/` : génération de la banque de grilles en Node.js.
- `data/` : banque de grilles au format JSON, embarquée dans l'application.

Un seul moteur sert à tout : générer, noter, produire les indices et vérifier les grilles. Le script de génération et l'application utilisent donc exactement la même logique.

**Contraintes iPadOS**

- L'écran cible est l'iPad Air 5 (10,9 pouces, 1180 × 820 points), en portrait et en paysage.
- Safari peut effacer les données d'un site web peu utilisé. L'application doit donc demander un stockage persistant (`navigator.storage.persist()`) et proposer un export/import de la sauvegarde.
- Pendant le développement, Claude Code doit indiquer comment tester sur l'iPad (serveur local accessible en Wi-Fi ou déploiement de prévisualisation).

## 4. Règles du killer sudoku

Chaque grille respecte les règles standard du killer sudoku, sans aucun chiffre donné au départ.

1. La grille fait 9 × 9 cases et compte 9 blocs de 3 × 3.
2. Chaque ligne, chaque colonne et chaque bloc contient les chiffres 1 à 9, une seule fois chacun.
3. Les cages sont des groupes de cases reliées par un côté. Elles couvrent toute la grille, sans se chevaucher.
4. Chaque cage porte une somme. Les chiffres de la cage doivent donner cette somme, sans répétition à l'intérieur de la cage.
5. La grille a une solution unique, que l'on peut trouver par déduction, sans essai-erreur (vérifié par le solveur logique, section 5).
6. La partie est gagnée quand les 81 cases sont remplies et correspondent à la solution.

**Contraintes sur la forme des cages, selon le niveau**

- Taille des cages : de 2 à 6 cases. Les cages de 7 cases ou plus sont interdites.
- Cages d'une seule case : 2 au maximum en HARD, aucune à partir d'EXPERT.
- Les paramètres précis (répartition des tailles, nombre maximal de cages à combinaison unique) sont regroupés dans un fichier de configuration par niveau, pour pouvoir être ajustés (section 5).

## 5. Niveaux de difficulté et notation

L'application propose cinq niveaux, de HARD à ULTIME. Le niveau d'une grille dépend des techniques nécessaires pour la résoudre, mesurées par un solveur logique qui raisonne comme un joueur humain.

### 5.1 Catalogue des techniques

Le solveur logique applique toujours la technique la plus simple disponible. Chaque étape réalisée rapporte des points. Les pondérations ci-dessous sont des valeurs de départ, à calibrer.

| Groupe | Techniques | Points par étape (initial) |
| --- | --- | --- |
| A – Base | Singletons nus et cachés, élimination par combinaisons de cage, règle des 45 (innie/outie d'une case), paires et triplets nus ou cachés, pointing pairs, box/line, chevauchement cage/unité | 1 à 5 |
| B – Avancé | Innies/outies de plusieurs cases, cage splitting, comparaison de cages, combinaisons croisées entre cages, règle de parité, quads, X-Wing, Y-Wing, XYZ-Wing, Swordfish | 10 à 30 |
| C – Diabolique | X-Cycles, XY-Chain, coloriage simple, 3D Medusa, Jellyfish, WXYZ-Wing, Aligned Pair Exclusion | 40 à 80 |
| D – Extrême | Chaînes d'inférences alternées (AIC), X-Cycles groupés, X-Wing et Swordfish à ailerons, ensembles presque verrouillés (ALS) | 100 et plus |

Une grille que le solveur logique ne résout pas entièrement est rejetée, même si sa solution est unique.

### 5.2 Définition des niveaux

| Niveau | Condition sur les techniques | Temps cible | Équivalent dans l'application de référence |
| --- | --- | --- | --- |
| HARD | Groupe A uniquement, au moins 3 étapes de règle des 45 | 20 à 25 min | HARD (\~25 min) |
| EXPERT | Au moins 2 étapes du groupe B, aucune du groupe C | \~30 min | EXTRA HARD (\~30 min) |
| DIABOLIQUE | Au moins 2 étapes du groupe C, aucune du groupe D | \~40 min | IMPOSSIBLE (35 à 40 min) |
| EXTRÊME | Au moins 1 étape du groupe D, ou au moins 5 du groupe C | 50 à 60 min | BONUS (\~50 min) |
| ULTIME | Au moins 3 étapes du groupe D, score dans les 10 % les plus élevés du niveau EXTRÊME | 60 à 90 min | Aucun |

En plus de la condition sur les techniques, chaque niveau a un intervalle de score (somme des points de toutes les étapes) à respecter.

**Famille « Long » d'ULTIME (règle C2 du calibrage, validée le 31 décembre 2026, voir `docs/calibrage/proposition-c2-2026-12.md`)**

- Une grille qui remplit toutes les conditions d'EXPERT (techniques, score, forme des cages, goulot isolé) et dont la résolution compte au moins 4 étapes de règle des 45 portant sur plusieurs lignes ou sur plusieurs colonnes à la fois est classée ULTIME, famille « Long ».
  - Étape comptée : une étape du groupe B issue de la règle des 45 dont la zone couvre au moins deux lignes ou au moins deux colonnes. Une zone d'un seul bloc, d'une seule ligne ou d'une seule colonne ne compte pas.
  - Le seuil (4) est dans `engine/difficulty.config.json`. Les conditions de techniques, de score et de forme d'ULTIME ne s'appliquent pas à ces grilles.
- Les autres grilles ULTIME forment la famille « Classique », dont les conditions ne changent pas.
- Les 73 grilles EXPERT reclassées gardent leur identifiant (EXP-n) et s'affichent « Ultime (ex-Expert #n) ». Une grille « Long » générée ensuite reçoit un identifiant ULT-n et s'affiche « Ultime Long #n ».
- **À revérifier** : le seuil, après 10 grilles « Long » terminées (le script de calibrage les compte à partir d'un export de sauvegarde).

### 5.3 Critères complémentaires

- **Pas de goulot isolé** : une grille est rejetée si elle est triviale sauf une seule étape difficile. Règle de départ : le score obtenu sans l'étape la plus difficile doit rester au-dessus du score minimal du niveau inférieur.
- **Cages à combinaison unique** : leur nombre maximal diminue quand le niveau augmente.
- **Points d'entrée** : le nombre de déductions possibles au départ est mesuré et enregistré. Moins il y en a, plus la grille est difficile.
- Chaque grille enregistre son score, la liste des techniques utilisées avec leur nombre d'occurrences, et la version du moteur qui l'a notée.

### 5.4 Calibrage

- Pondérations, seuils et paramètres de cages sont regroupés dans un seul fichier, `engine/difficulty.config.json`, modifiable sans toucher au code.
- Après chaque grille terminée, l'application propose trois boutons : « Trop facile », « Bon niveau », « Trop dur ». Elle enregistre le choix avec le temps réalisé.
- Un script `npm run calibrate` lit un export de la sauvegarde. Il compare les temps réels aux temps cibles et propose de nouveaux seuils, à appliquer lors de la génération suivante de la banque.
  - *Note du 31 décembre 2026* : cette commande n'existe pas encore. Le script `scripts/c3-report.ts` (rapport C3 du calibrage) lit déjà un export et mesure chaque grille jouée ; il pourra devenir `npm run calibrate`. Ce qu'il produit contient des temps de jeu et des ressentis : il l'écrit dans `rapports-locaux/`, dossier exclu du dépôt.

## 6. Génération et banque de grilles

Les grilles sont produites à l'avance sur ordinateur par un script. Elles sont livrées dans l'application sous forme de banque, et l'on peut en ajouter à tout moment sans perdre l'historique de jeu.

### 6.1 Algorithme de génération

1. Générer une solution complète aléatoire, par retour arrière (backtracking) avec un ordre de chiffres tiré au hasard.
2. Découper la grille en cages, en faisant grandir des régions reliées entre elles. Les tailles suivent le profil du niveau visé, et une cage ne peut pas contenir deux fois le même chiffre.
3. Vérifier l'unicité de la solution avec le solveur exact, qui s'arrête dès qu'il trouve une deuxième solution.
4. Si la solution n'est pas unique, modifier localement les cages concernées (fusion ou redécoupage), puis vérifier à nouveau.
5. Noter la grille avec le solveur logique (section 5). Rejeter les grilles impossibles à résoudre par déduction ou déséquilibrées.
6. Classer la grille dans son niveau, puis éliminer les doublons (empreinte calculée après normalisation par symétries et permutation des chiffres).

### 6.2 Banque initiale

| Niveau | Nombre de grilles visé |
| --- | --- |
| HARD | 300 |
| EXPERT | 300 |
| DIABOLIQUE | 200 |
| EXTRÊME | 100 |
| ULTIME | 30 (à confirmer selon le temps de génération réel) ; au moins 60 Classique et 73 Long après le calibrage de décembre 2026 |

Les grilles très difficiles sont rares quand on génère au hasard. Le script doit donc pouvoir tourner longtemps, sur plusieurs cœurs en parallèle, et reprendre là où il s'était arrêté.

### 6.3 Format d'une grille

```json
{
  "id": "EXP-0042",
  "level": "EXPERT",
  "number": 42,
  "score": 312,
  "techniques": { "innies_outies_multi": 3, "cage_splitting": 1, "x_wing": 1 },
  "entryPoints": 4,
  "cages": [ { "sum": 17, "cells": [0, 1, 10] } ],
  "solution": "81 chiffres, de la case en haut à gauche à celle en bas à droite",
  "engineVersion": "1.0.0",
  "createdAt": "2026-11-11"
}
```

Champs facultatifs (règle C2, section 5.2) :
- `"family": "long"` pour une grille de la famille « Long » d'ULTIME (absent pour une grille Classique) ;
- `"originLevel": "EXPERT"` pour une grille reclassée : son identifiant et son numéro restent ceux de son niveau d'origine.

Les grilles « Long » sont rangées dans un fichier à part, `data/bank-ultime-long.json`. Un numéro n'est jamais réutilisé, même par une grille qui a changé de niveau : une nouvelle grille EXPERT ne reprendra pas le numéro d'une grille reclassée.

Les cases sont numérotées de 0 à 80, ligne par ligne. L'identifiant d'une grille livrée avec l'application ne change jamais. Seule exception, pour une grille importée : voir la section 6.4.

### 6.4 Commandes et ajout de grilles

- `npm run generate -- --level EXPERT --count 100` : génère des grilles, affiche la progression et un rapport (nombre obtenu par niveau, temps moyen par grille).
- Les nouvelles grilles sont ajoutées à la banque. Une grille déjà présente n'est jamais écrasée.
- Dans l'application, le menu Réglages permet d'importer un fichier de banque complémentaire, sans perte d'historique. Chaque grille du fichier est vérifiée :
  - une grille identique à une grille déjà connue (à une rotation ou une symétrie près) est écartée : rien n'est jamais remplacé ;
  - une grille qui a plusieurs solutions est refusée, car le mode erreurs compterait comme faux un chiffre juste pour une autre solution ;
  - une grille nouvelle dont le numéro est déjà pris reçoit un identifiant libre : le préfixe « IMP- » devant l'identifiant d'origine (« IMP-HRD-0051 »), puis « IMP-2- », « IMP-3- »… si celui-ci est pris aussi ;
  - le message de fin d'import indique combien de grilles ont été ajoutées, écartées et refusées.
- Si une mise à jour de l'application livre une grille sous un identifiant déjà utilisé par une grille importée différente, la grille importée change d'identifiant au démarrage, selon la même règle. Sa partie en cours, son historique et son statut de favori la suivent ; la grille livrée garde son identifiant. *(Règle ajoutée après la relecture du code du 15 novembre 2026.)*
- Option V1.1 : génération directement sur l'iPad, dans un Web Worker, pour les niveaux HARD et EXPERT uniquement (bouton « Générer une grille »). Prévoir d'abord une mesure du temps de génération réel sur l'iPad.

## 7. Écran de jeu

L'écran de jeu reprend la disposition de l'application de référence : la grille occupe le haut de l'écran, le double clavier le bas. En paysage, le clavier passe à droite de la grille.

### 7.1 Barre supérieure

- À gauche : le nom de la grille (par exemple « Expert #042 ») et un bouton de retour à l'accueil.
- À droite : le compteur d'erreurs (« Erreurs : 1 / 3 », si le mode erreurs est actif, section 7.6), le bouton pause et le chronomètre (format hh:mm:ss).
- Un menu donne accès à : recommencer la grille (section 7.7), ajuster les aides de la partie, mettre la grille en favori.

### 7.2 Grille

- La grille est carrée et aussi grande que l'écran le permet.
- Traits : fins et gris entre les cases, épais et noirs entre les blocs 3 × 3.
- Cages : un liseré gris-mauve d'environ 3 px, tracé à l'intérieur des cases avec un retrait d'environ 4 px. C'est le style de l'application de référence ; la couleur et l'épaisseur sont réglables.
- Somme de la cage : en petit, en haut à gauche de sa première case (celle située le plus en haut, puis le plus à gauche), sur un fond blanc pour rester lisible.
- Chiffres définitifs : en grand, centrés dans la case. Un chiffre faux s'affiche en rouge si le mode erreurs est actif (section 7.6).
- Notes : affichées par défaut en ligne, au centre de la case, dans l'ordre de saisie (comme dans l'application de référence). En option, une grille 3 × 3 triée.
- Case sélectionnée : bordure de couleur. Toute sa cage est surlignée en vert clair.
- Sélection multiple : en faisant glisser le doigt ou l'Apple Pencil, qui fonctionne comme un doigt.

### 7.3 Clavier

| Zone | Contenu |
| --- | --- |
| Colonne gauche | Annuler, Rétablir, Indice |
| Pavé chiffres (grand) | 1 à 9 : saisie d'un chiffre définitif |
| Pavé notes (plus petit, autre teinte) | 1 à 9 : ajoute la note, ou la retire si elle est déjà présente |
| Colonne droite | Combinaisons (somme et nombre de cases au choix), Calculatrice, Menu Options (icône crayon) |

- Toutes les touches du clavier réagissent dès que le doigt se pose, sans attendre qu'il se relève, et ne changent pas de taille pendant l'appui (retours d'essai du 15 novembre 2026 : des appuis n'étaient pas pris en compte).
- Un chiffre définitif remplace les notes de la case. Avec plusieurs cases sélectionnées, il ne s'inscrit que dans la dernière case touchée, pour ne jamais poser deux fois le même chiffre d'un coup (évolution E6).
- Une note s'applique à toutes les cases sélectionnées (sauf refus, ci-dessous).
- L'effacement passe par le menu Options (« Effacer la sélection », « Tout effacer »).
- Annuler et Rétablir couvrent toutes les actions sur la grille : chiffres, notes, cages virtuelles. L'historique n'a pas de limite et il est conservé dans la sauvegarde.

**Saisies impossibles refusées (évolution E6, 31 décembre 2026)**

Une partie des erreurs comptées venait de la saisie (mauvaise touche, note posée par inattention), pas du raisonnement.

1. **Notes** : une note est refusée dans une case dont la ligne, la colonne, le bloc ou la cage contient déjà ce chiffre en définitif (chiffre faux compris : il faut d'abord l'effacer). Avec une sélection multiple, la note est ajoutée aux seules cases qui l'autorisent. Retirer une note n'est jamais refusé.
2. **Chiffre définitif** : même règle. Le chiffre est refusé, la case reste inchangée et aucune erreur n'est comptée.
3. **Retour visuel** : la ou les cases qui contiennent déjà ce chiffre clignotent brièvement (environ 0,5 s). Pas de son, pas de fenêtre.
4. Le nettoyage automatique des notes (section 9) reste actif par défaut : placer un chiffre le retire immédiatement des notes de la ligne, de la colonne, du bloc et de la cage.
5. Un chiffre absent de ces unités mais faux par rapport à la solution reste autorisé ; il compte comme une erreur (section 7.6).
6. Seules les vraies cages comptent, pas les cages virtuelles. L'indice n'est jamais refusé.
7. Deux aides de la section 9 commandent ces refus. Comme le mode erreurs, elles se règlent dans les Réglages et sont fixées au début de chaque partie : elles n'apparaissent pas dans « Aides de la partie ».

**Mode fenêtre : pavés dédiés à la calculatrice ou à Combinaisons (évolution E7, 31 décembre 2026)**

Le joueur doit savoir sans hésiter si les pavés écrivent dans la grille ou dans une fenêtre (une cause d'erreurs comptées : il croyait la calculatrice ouverte et ses chiffres s'inscrivaient dans la grille).

1. Tant que la calculatrice ou « Combinaisons » est ouverte, les deux pavés (chiffres et notes) écrivent dans la fenêtre active : la dernière touchée, ou la seule ouverte.
2. Les deux pavés prennent alors une teinte dédiée, nettement différente du mode grille et de la teinte du pavé des notes. Un bandeau au-dessus des pavés affiche en grand le nom de la fenêtre active (« CALCULATRICE » ou « COMBINAISONS »).
3. La grille est légèrement grisée et ne réagit à aucune saisie : ni les pavés, ni le clavier physique, ni l'effacement. Annuler et Rétablir sont désactivés (dans la colonne gauche, le menu Options et au clavier physique). Indice et le menu Options restent actifs.
4. Toucher une case pendant ce temps la sélectionne seulement, prête pour la fermeture de la fenêtre.
5. Une fenêtre ne se ferme qu'à la demande du joueur (bouton « x » ou icône de l'outil), jamais automatiquement. À la fermeture de la dernière fenêtre, les pavés retrouvent immédiatement leur apparence normale.

### 7.4 Outils killer

- **Combinaisons de la cage** : retirée le 15 novembre 2026 (second retour d'essai), remplacée par le bouton « ? » sur la grille (voir plus bas). On ne barre plus de combinaison à la main.
- **Combinaisons** (anciennement « Calculatrice » ; évolution E3) : fenêtre flottante indépendante de la grille, comme dans l'application de référence. Deux champs, « Somme » et « Nombre de cases », se remplissent avec l'un ou l'autre des deux pavés, chiffre par chiffre (évolution E7, section 7.3). Une touche « 0 » permet d'écrire les nombres à deux chiffres (1 puis 0 pour 10, 2 puis 5 pour 25). Une touche « C » vide le champ actif. Un toucher sur un champ le rend actif. Le bouton « Lister les combinaisons » affiche toutes les combinaisons possibles, par exemple 25 en 4 cases. En option, on peut ajouter des chiffres obligatoires ou exclus.
- **Calculatrice** (évolution E3) : une vraie calculatrice, avec sa propre icône. Fenêtre flottante et déplaçable, qui ne masque pas la grille plus que nécessaire. Touches 0, +, −, ×, ÷, = et C (tout effacer) ; les chiffres 1 à 9 se tapent avec l'un ou l'autre des deux pavés, qui changent de teinte tant que la calculatrice est ouverte (second retour d'essai du 15 novembre 2026 : inutile de répéter les chiffres déjà présents à l'écran ; évolution E7, section 7.3). Elle affiche l'opération en cours et le résultat. Le dernier résultat reste affiché quand on ferme puis rouvre la calculatrice pendant la partie. Ses touches font au moins 60 px de haut, pour être utilisables avec de gros doigts (retours d'essai du 15 novembre 2026).
- Les fenêtres « Combinaisons » et « Calculatrice » ne sont pas des aides : elles restent disponibles même avec le préréglage Puriste.

**Somme et combinaisons rapides (« + » et « ? »)**

Retours d'essai du 15 novembre 2026 : elles remplacent le mode Somme de l'évolution E4 (bouton « Somme »), retiré.

1. Quand la sélection contient plusieurs cases portant la somme d'une cage (le petit nombre en haut à gauche), un petit bouton « + » apparaît sur la grille, à côté de la dernière case sélectionnée. Le toucher affiche à sa place le total de ces sommes, par exemple 13 + 9 + 2 = 24. Seules les sommes des cages comptent, pas les chiffres posés.
2. Quand la sélection compte plusieurs cases mais une seule somme de cage, un bouton « ? » apparaît : il ouvre « Combinaisons » sur cette somme et le nombre de cases sélectionnées.
3. Quand une seule case est sélectionnée, le bouton « ? » ouvre « Combinaisons » sur toute sa cage (sa somme et son nombre de cases).
4. Dans la liste ouverte par « ? », les combinaisons qui contredisent les chiffres déjà posés dans ces cases sont grisées (aide « Filtrage des combinaisons »).
5. Ces boutons disparaissent dès que la sélection change.

**Cages virtuelles (refonte, évolution E5)**

Une cage virtuelle sert à noter une déduction du type « ces cases font X au total », puis à exploiter cette information comme une vraie cage. Refonte confirmée par l'utilisateur le 12 novembre 2026.

*Retours d'essai du 15 novembre 2026 : le bouton et la fenêtre « Cages virtuelles » sont retirés du clavier. On ne peut donc plus en créer ; celles qui existent déjà dans une partie restent affichées, utilisées par les combinaisons et les conflits, et effacées par « Recommencer la grille ». Les règles ci-dessous restent valables pour elles.*

1. **Création rapide** : on sélectionne des cases, puis « Créer une cage virtuelle ». L'application propose la somme quand elle peut la calculer :
   - sélection = réunion de cages entières → somme de ces cages ;
   - sélection = une ligne, une colonne ou un bloc moins des cages entières → 45 moins ces cages ;
   - sinon, le joueur saisit la somme lui-même.
2. **Affichage** : contour en pointillé d'une couleur distincte, avec la somme dans un petit cadre de la même couleur. Plusieurs cages virtuelles peuvent coexister, chacune avec sa couleur.
3. **Exploitation** :
   - si les cases de la cage virtuelle se voient toutes deux à deux (même ligne, colonne, bloc ou même cage : donc sans chiffre répété), leurs combinaisons étaient listées (fenêtre retirée le 15 novembre 2026) ;
   - sinon, elle affiche seulement la somme et le nombre de cases, et indique que des chiffres peuvent se répéter ;
   - le signalement des conflits vérifie aussi les cages virtuelles (somme dépassée, combinaison impossible).
4. **Gestion** : retirée avec la fenêtre « Cages virtuelles » (retours d'essai du 15 novembre 2026). Les cages virtuelles existantes restent sauvegardées avec la partie et sont effacées par « Recommencer la grille ».
5. Une cage virtuelle fausse (somme incompatible avec la solution) n'est jamais signalée comme fausse : c'est une note du joueur.

**Menu Options (icône crayon)**

Une fenêtre flottante regroupe les commandes suivantes :

1. Tout effacer : vide toute la grille, après confirmation.
2. Effacer la sélection : vide les cases sélectionnées.
3. Remplir toutes les notes : inscrit tous les candidats possibles dans chaque case vide.
4. Recommencer la grille (section 7.7).
5. Annuler.
6. Rétablir.
7. Fermer.

### 7.5 Pause et fin de partie

- La pause masque la grille et arrête le chronomètre. Le chronomètre s'arrête aussi quand l'application passe en arrière-plan.
- En fin de partie, un écran récapitule le temps, le nombre d'indices, de vérifications et d'erreurs. Il propose les boutons de ressenti (section 5.4), puis « Rejouer », « Grille suivante » et « Bibliothèque ».

### 7.6 Vérification immédiate et limite de 3 erreurs (évolution E1)

Le joueur veut savoir tout de suite qu'un chiffre est faux, pour repérer où son raisonnement a déraillé, et s'obliger à réfléchir avant de poser un chiffre.

1. Dès qu'un chiffre définitif est posé, il est comparé à la solution.
2. S'il est faux, il s'affiche en rouge et le compteur d'erreurs augmente de 1.
3. Le compteur s'affiche dans la barre supérieure, à côté du chronomètre : « Erreurs : 1 / 3 ».
4. Un chiffre faux reste affiché en rouge jusqu'à ce qu'il soit effacé ou remplacé. L'effacer ne retire pas l'erreur du compteur.
5. Les notes ne sont jamais vérifiées et ne comptent pas comme des erreurs.
6. Annuler ne retire pas une erreur du compteur (une erreur reste une erreur), mais remet exactement l'état précédent : la case retrouve ses notes, et les cases voisines retrouvent celles que le nettoyage automatique avait retirées.
7. À la 3e erreur, la partie s'arrête :
   - la grille est bloquée (plus aucune saisie possible) ;
   - un écran « Partie perdue » affiche le temps écoulé et propose « Recommencer la grille » ou « Retour à l'accueil » ;
   - la partie est enregistrée dans l'historique comme « perdue ».
8. Réglage « Mode erreurs » (vérification immédiate + limite de 3 erreurs), activé par défaut. Il peut être désactivé dans les Réglages, mais seulement entre deux parties : il est fixé au début de chaque partie et ne change pas en cours de partie, pour ne pas fausser les statistiques.
9. Statistiques : nombre de parties perdues par niveau, et nombre moyen d'erreurs par partie terminée (section 10).

### 7.7 Recommencer une grille à zéro (évolution E2)

1. La commande « Recommencer la grille » est accessible :
   - dans le menu de la barre supérieure ;
   - dans le menu Options (icône crayon) ;
   - sur l'écran « Partie perdue » ;
   - dans la bibliothèque, sur chaque grille.
2. Une confirmation est demandée, sauf depuis l'écran « Partie perdue ».
3. Effet : la grille est vidée (chiffres, notes, cages virtuelles, historique d'annulation), le chronomètre repart à 00:00:00 et le compteur d'erreurs à 0.
4. La tentative précédente reste dans l'historique de la grille, marquée « abandonnée » (ou « perdue » si elle s'est arrêtée à 3 erreurs).

## 8. Bibliothèque et autres écrans

Aucune grille ne disparaît jamais de la bibliothèque : toute grille peut être reprise ou recommencée à zéro, à tout moment.

### 8.1 Accueil

- Un grand bouton « Reprendre » ouvre la dernière partie en cours.
- Cinq tuiles « Nouvelle grille », une par niveau, affichent le nombre de grilles encore jamais jouées.
- Des accès mènent à la Bibliothèque, aux Statistiques et aux Réglages.
- « Nouvelle grille » tire au hasard une grille jamais jouée du niveau. S'il n'en reste plus, l'application le signale et propose la grille terminée la plus anciennement jouée.
- Tuile ULTIME (règle C2) : elle ouvre un choix « Classique », « Long » ou « Mélange », avec le nombre de grilles jamais jouées de chaque famille. Le dernier choix est présélectionné et reste modifiable. « Mélange » tire d'abord la famille à pile ou face, puis une grille de cette famille ; si une famille n'a plus de grille jamais jouée, l'autre est prise. « Grille suivante », à la fin d'une partie ULTIME, reprend le dernier choix.

### 8.2 Bibliothèque

- Les grilles sont regroupées par niveau. Chacune est affichée avec une miniature, son numéro et son statut : jamais jouée, en cours (avec le temps écoulé), terminée (avec le meilleur temps), perdue (dernière tentative arrêtée à 3 erreurs), favorite.
- Filtres : niveau, statut, favoris. Quand le filtre de niveau est ULTIME, un filtre de famille apparaît : Toutes, Classique, Long.
- Titre d'une grille : « Niveau #numéro » ; « Ultime Long #n » pour une grille Long générée en ULTIME ; « Ultime (ex-Expert #n) » pour une grille reclassée.
- Tris : numéro, meilleur temps, date de dernière partie, score de difficulté.
- Actions sur une grille : Jouer ou Reprendre, Recommencer à zéro, Ajouter aux favoris ou les retirer, consulter l'historique des parties de la grille.
- Plusieurs parties peuvent être en cours en même temps, sur des grilles différentes.

### 8.3 Réglages

- Les aides et leurs valeurs par défaut (section 9).
- Le mode erreurs (section 7.6), activé par défaut ; un changement ne s'applique qu'aux parties suivantes.
- L'affichage des notes : en ligne ou en grille 3 × 3.
- Le thème : clair, sombre ou automatique.
- La couleur du liseré des cages et du surlignage.
- L'export et l'import de la sauvegarde (fichier JSON).
- L'import d'un fichier de banque complémentaire.
- Une page « À propos » : version de l'application et du moteur, nombre de grilles par niveau.

## 9. Aides désactivables

Toutes les aides peuvent être activées ou désactivées dans les Réglages, et ajustées en cours de partie. Un préréglage « Puriste » désactive tout sauf le surlignage.

| Aide | Par défaut | Description |
| --- | --- | --- |
| Surlignage ligne, colonne et bloc | Activée | Met en évidence les zones liées à la case sélectionnée |
| Surlignage des chiffres identiques | Activée | Met en évidence toutes les cases qui contiennent le chiffre sélectionné |
| Signalement des conflits | Activée | Marque en rouge un doublon (ligne, colonne, bloc, cage) ou une somme de cage impossible |
| Refuser une note déjà placée dans la ligne, la colonne, le bloc ou la cage | Activée | Évolution E6 (section 7.3) ; réglée entre deux parties seulement |
| Refuser un chiffre déjà placé dans la ligne, la colonne, le bloc ou la cage | Activée | Évolution E6 (section 7.3) ; réglée entre deux parties seulement |
| Nettoyage automatique des notes | Activée | Retire une note devenue impossible après la saisie d'un chiffre dans la même ligne, colonne, bloc ou cage |
| Filtrage des combinaisons | Activée | Grisé des combinaisons incompatibles avec les chiffres déjà posés |
| Notes automatiques | Activée | Commande « Remplir toutes les notes » du menu Options (section 7.4) ; la masquer si l'aide est désactivée |
| Vérification | À la demande | Bouton qui marque les chiffres faux par rapport à la solution ; sans objet quand le mode erreurs est actif (les chiffres faux sont déjà signalés), le bouton est alors masqué |
| Indice | À la demande | Révèle le chiffre de la case sélectionnée, 3 fois au plus par partie (voir ci-dessous) |

**Indice**

Retours d'essai du 15 novembre 2026 : l'indice progressif (technique, explication, application) est retiré, car ses explications n'aidaient pas en pratique. Il est remplacé par :

1. On sélectionne une case, puis on touche « Indice » : le bon chiffre s'inscrit dans la case, à la place d'un chiffre faux éventuel. Ce chiffre n'est jamais compté comme une erreur.
2. Au plus 3 indices par partie : le bouton affiche le nombre restant, puis se grise.
3. Sans case sélectionnée, ou si la case contient déjà le bon chiffre, aucun indice n'est consommé.

Les indices et les vérifications utilisés sont comptés dans l'historique. Une partie terminée avec au moins un indice est marquée comme telle dans les statistiques.

## 10. Sauvegarde, historique et statistiques

Tout est enregistré automatiquement, à chaque action, dans IndexedDB. On retrouve donc une partie exactement dans l'état où on l'a laissée.

- **État sauvegardé pour chaque partie** : chiffres, notes et leur ordre de saisie, cages virtuelles, historique d'annulation, temps écoulé.
- **État sauvegardé (complément E1)** : compteur d'erreurs, mode erreurs de la partie, partie perdue ou non.
- **Historique par grille** : une ligne par partie, avec la date de début, la date de fin, la durée, le résultat (terminée, abandonnée, perdue), le nombre d'indices, de vérifications et d'erreurs, et le ressenti.
- **Niveau d'une partie** : celui de la grille au début de la partie. Une partie commencée en EXPERT sur une grille reclassée ensuite en ULTIME reste comptée en EXPERT. Les statistiques ne séparent pas les familles d'ULTIME.
- **Statistiques par niveau** : grilles terminées, temps moyen et médian, meilleur temps, pourcentage de parties sans indice, série en cours de parties sans indice, nombre de parties perdues, nombre moyen d'erreurs par partie terminée.
- **Évolution** : un graphique du temps moyen par niveau, mois par mois.
- **Export et import** : un fichier JSON complet, qui contient la progression, l'historique et les réglages. La banque de grilles n'y figure pas, puisqu'elle est fournie avec l'application.
- **Compatibilité** : le schéma de données est versionné, avec une migration automatique lors des mises à jour de l'application.

## 11. Mode Enquête (V2)

Le mode Enquête reprend la mécanique du Murdoku (Manuel Garand) : placer des personnages sur un plan selon des indices pour démasquer le meurtrier. Il ne reprend ni son nom, ni ses grilles, ni ses illustrations : tout est généré par l'application.

### 11.1 Règles

1. La grille est carrée, de 6 × 6 à 9 × 9 cases. Elle est découpée en pièces (par exemple cuisine, salon, bureau).
2. Elle accueille N personnages pour une grille N × N : N − 1 suspects et une victime.
3. Chaque ligne et chaque colonne contient exactement un personnage.
4. Certaines cases sont occupées par du mobilier. Les meubles bloquants (étagère, table, plante) ne peuvent pas recevoir de personnage ; les meubles occupables (chaise, lit, canapé) le peuvent.
5. Chaque suspect a un indice. Types d'indices :
   - dans telle pièce, ou pas dans telle pièce ;
   - à côté de tel objet (case adjacente par un côté, dans la même pièce) ;
   - assis sur tel type de meuble ;
   - dans telle ligne ou telle colonne ;
   - dans la même pièce qu'un autre personnage, ou dans une pièce différente ;
   - seul dans sa pièce ;
   - un nombre donné de cases au nord, au sud, à l'est ou à l'ouest d'un autre personnage.
6. Le meurtrier est la seule personne qui se trouve seule dans une pièce avec la victime.

### 11.2 Génération

1. Créer le plan : découpage en pièces et mobilier, à partir de modèles de décor.
2. Placer aléatoirement les personnages selon les règles 3 et 4, en s'assurant qu'une seule personne partage une pièce avec la victime.
3. Générer un grand nombre d'indices vrais, puis en retenir un ensemble minimal qui garantit une solution unique (vérification par un solveur).
4. Noter la difficulté selon la profondeur de déduction nécessaire et la taille de la grille. Trois niveaux sont prévus : Difficile, Expert et Diabolique.

### 11.3 Interface

- Le plan s'affiche avec des pièces colorées et des icônes simples pour le mobilier.
- Un panneau liste les personnages et leurs indices. Un indice déjà exploité peut être coché.
- Le joueur pose un personnage sur une case, ou marque une case d'une croix pour l'exclure. Annuler et Rétablir sont disponibles.
- Une fois tous les personnages placés, le joueur désigne le meurtrier, puis l'application valide la solution.
- La bibliothèque, l'historique et les statistiques fonctionnent comme pour le killer.

## 12. Exigences non fonctionnelles

| Domaine | Exigence |
| --- | --- |
| Performance | Ouverture de l'application en moins de 2 s ; réaction à un toucher en moins de 50 ms ; indice calculé en moins de 1 s |
| Hors ligne | 100 % des fonctions disponibles en mode avion après la première installation |
| Lisibilité | Sommes de cage d'au moins 11 pt ; contraste conforme au niveau AA des WCAG ; thème sombre |
| Confidentialité | Aucun appel réseau en dehors du chargement de l'application ; aucune mesure d'audience ; aucun compte |
| Langue | Interface en français ; tous les textes regroupés dans un seul fichier |
| Qualité du code | TypeScript strict ; linter et formatage automatiques ; tests unitaires du moteur, avec au moins 3 cas par technique du solveur logique |
| Fiabilité des grilles | Tests automatiques : chaque grille de la banque a une solution unique et le solveur logique la résout entièrement |
| Documentation | Un README qui explique comment installer, lancer, tester, générer des grilles, déployer et installer l'application sur l'iPad |

### 12.1 Sécurité et confidentialité

L'application ne collecte aucune donnée. Le principal risque est donc ailleurs : qu'une information personnelle de l'utilisateur se retrouve dans le dépôt ou dans l'historique Git. Les règles ci-dessous sont obligatoires.

**Aucune information personnelle dans le projet**

- Ne jamais mettre dans le dépôt : nom réel, adresse e-mail personnelle, photos, captures d'écran de l'iPad, chemins de fichiers locaux contenant un nom (par exemple `C:\Users\...`), mots de passe, clés ou jetons d'accès.
- Un fichier `.gitignore` exclut dès le départ les fichiers locaux, les sauvegardes exportées, les fichiers `.env` et les dossiers d'environnement.
- Avant chaque commit, Claude Code relit les fichiers modifiés et signale toute information personnelle ou secrète.
- Un contrôle automatique bloque les commits et les envois qui contiennent une information personnelle, et GitHub le refait après l'envoi (fiche `docs/fiche-controle-confidentialite.md`). La liste des termes privés n'est jamais dans le dépôt.

**Identité Git anonyme**

- Avant le premier commit, Claude Code vérifie la configuration Git (`git config user.name` et `user.email`) et l'affiche à l'utilisateur.
- Les commits doivent utiliser un pseudonyme et l'adresse « noreply » fournie par GitHub, jamais l'adresse e-mail personnelle. Chaque commit public affiche en effet le nom et l'adresse de son auteur.
- Sur GitHub, l'utilisateur active les options « Keep my email addresses private » et « Block command line pushes that expose my email ».

**Application en ligne**

- Pas de nom de domaine personnalisé : un nom de domaine acheté peut être rattaché à l'identité de son propriétaire.
- Politique de sécurité du contenu (CSP) stricte : l'application ne peut charger des fichiers et se connecter qu'à sa propre adresse (`default-src 'self'`).
- Aucune ressource externe : polices, icônes et bibliothèques sont incluses dans l'application. Aucune police Google Fonts ni aucun CDN.
- Non-référencement : balise `<meta name="robots" content="noindex, nofollow">` et fichier `robots.txt` qui interdit l'indexation.

**Mentions**

- README : « Projet personnel, non destiné à la diffusion. Tous droits réservés. »
- Fichier `LICENSE` : tous droits réservés, aucune réutilisation autorisée sans accord écrit.
- Page « À propos » de l'application : la même mention.

**Dépendances**

- Le moins de bibliothèques externes possible, chacune justifiée.
- Fichier `package-lock.json` versionné ; `npm audit` lancé à chaque étape, sans vulnérabilité haute ou critique tolérée.
- Alertes Dependabot activées sur le dépôt.
- *Point du 31 décembre 2026* : TypeScript 7 est ignoré par Dependabot (`.github/dependabot.yml`), car typescript-eslint ne l'accepte pas encore. Deux alertes modérées sur minimatch restent ouvertes, avec trois alertes modérées de `npm audit` sur glob : elles viennent de l'outil PWA (vite-plugin-pwa → workbox-build → glob 11.1.0 → minimatch 10). Seuls des outils de construction sont concernés, rien de ce qui est installé sur l'iPad. On ne force pas minimatch 11 : le correctif automatique de npm ramènerait vite-plugin-pwa à une version 1, avec des changements incompatibles.

**Compte GitHub (à la charge de l'utilisateur)**

- Pseudonyme sans lien avec le nom réel ; profil sans photo, nom, ville ni employeur.
- Double authentification (2FA) activée.

## 13. Plan de développement et critères de recette

Claude Code développe l'application en neuf étapes, dans l'ordre. Une étape n'est terminée que lorsque ses tests passent et que son critère de recette est rempli. Chaque étape fait l'objet d'au moins un commit.

| Étape | Contenu | Critère de recette |
| --- | --- | --- |
| 1. Socle et solveur exact | Projet Vite/TypeScript, modèle de grille et de cages, solveur exact qui compte les solutions (arrêt à 2) | Résout un jeu de grilles killer de test ; détecte correctement les grilles à solutions multiples |
| 2. Solveur logique et notation | Techniques des groupes A et B, puis C et D ; trace lisible de chaque étape ; calcul du score ; fichier de configuration | Au moins 3 tests par technique ; la trace d'une grille de test est lisible par un humain |
| 3. Générateur et banque | Algorithme de la section 6, script en ligne de commande, dédoublonnage, rapport | Banque initiale produite ; 100 % des grilles uniques et résolues par déduction ; rapport de répartition par niveau |
| 4. Écran de jeu | Grille SVG, sélection simple et multiple, double clavier, notes, annuler/rétablir, chronomètre, pause, victoire | Une partie complète jouable sur iPad, en portrait et en paysage |
| 5. Outils et aides | Combinaisons, calculatrice, cages virtuelles, aides de la section 9, indice progressif (remplacé le 15 novembre 2026, voir section 9) | Chaque aide s'active et se désactive ; l'indice nomme correctement la technique sur 10 positions de test |
| 6. Bibliothèque et données | Accueil, bibliothèque, sauvegarde automatique, historique, statistiques, réglages, export et import | Fermer puis rouvrir l'application restitue exactement chaque partie ; une grille terminée se rejoue |
| 7. PWA et déploiement | Manifeste, icône, service worker, déploiement GitHub Pages, guide d'installation sur l'iPad | Installation depuis Safari ; fonctionnement complet en mode avion |
| 8. Calibrage | Script de calibrage ; 10 grilles jouées par niveau ; ajustement des seuils ; régénération si besoin | Temps réels dans les fourchettes de la section 5.2, à ± 20 % près |
| 9. Mode Enquête (V2) | Section 11 | Grilles générées à solution unique ; une enquête complète jouable |

**Évolutions du 12 novembre 2026** (fiche `docs/evolutions-2026-11-12.md`), à réaliser avant le calibrage (étape 8), dans cet ordre. Chaque évolution a ses tests, sa mise à jour du cahier des charges, un commit séparé et une vérification de confidentialité avant l'envoi sur GitHub.

| Évolution | Contenu | Critère de recette |
| --- | --- | --- |
| E2 + E1 | Recommencer une grille (7.7) ; vérification immédiate et limite de 3 erreurs (7.6) | Un chiffre faux s'affiche en rouge et compte une erreur ; à la 3e, la grille se bloque et l'écran « Partie perdue » permet de recommencer ; l'historique distingue terminée, abandonnée et perdue |
| E3 | « Combinaisons » (ancienne calculatrice) et vraie calculatrice (7.4) | Une opération enchaînée (par exemple 45 − 17 − 9 =) donne le bon résultat ; le résultat reste affiché à la réouverture |
| E4 | Somme de cages, bouton « + » (7.4) | Après confirmation du fonctionnement : le total et la différence avec la règle des 45 sont justes sur 5 sélections de test |
| E5 | Refonte des cages virtuelles (7.4) | Après confirmation : somme proposée juste sur les trois cas de création ; conflits signalés ; combinaisons utilisables quand les cases se voient |

**Retours d'essai du 15 novembre 2026**, à réaliser avant le calibrage (étape 8) :

| Retour | Contenu | Critère de recette |
| --- | --- | --- |
| R2 | Touches réactives dès que le doigt se pose (7.3) | Un appui sur une touche inscrit toujours le chiffre, même bref ou un peu glissé |
| R1 | Indice : chiffre de la case sélectionnée, 3 par partie (section 9) | Le bon chiffre s'inscrit ; jamais compté comme erreur ; bouton grisé après 3 indices |
| R3 | « + » et « ? » sur la grille ; boutons « Somme » et « Cages virtuelles » retirés (7.4) | Total juste des sommes de cages sélectionnées ; combinaisons justes pour une seule somme |
| R4 | Calculatrice agrandie (7.4) | Touches d'au moins 60 px de haut |
| R5 | Calculatrice réduite à + − × ÷ = 0 C, chiffres au grand pavé ; « Combinaisons de la cage » retirée, « ? » aussi sur une seule case, combinaisons impossibles grisées (7.3, 7.4) | Un calcul complet (13 + 9 + 2 =) se fait avec le grand pavé ; « ? » sur une case donne les combinaisons de toute sa cage, grisées selon les chiffres posés |

**Évolutions du 31 décembre 2026** (fiche `docs/evolutions-2026-12-31.md`), à réaliser avant la suite du calibrage, dans cet ordre :

| Évolution | Contenu | Critère de recette |
| --- | --- | --- |
| E7 | Mode fenêtre impossible à confondre (7.3) | Pendant que la calculatrice ou « Combinaisons » est ouverte, aucune touche des pavés ne modifie la grille ; l'état (grille ou fenêtre) est identifiable au premier coup d'œil, sans lire de texte en petit |
| E6 | Saisies impossibles refusées (7.3, 9) | Une note 5 est refusée dans toute case dont la ligne, la colonne, le bloc ou la cage contient un 5 définitif, et la case du 5 clignote ; un chiffre en double est refusé sans erreur comptée ; un chiffre autorisé mais faux est accepté, en rouge, et compté ; tests sur les quatre unités et la sélection multiple |

**Calibrage du 31 décembre 2026** (fiche `docs/fiche-calibrage-2026-12.md`) :

| Point | Contenu | Critère de recette |
| --- | --- | --- |
| C3 | Rapport sur les grilles mal classées (`docs/calibrage/rapport-c3-2026-12.md`) | Livré avant toute modification des poids ; poids inchangés |
| C2 | Famille « Long » d'ULTIME (5.2, 6.3, 8.1, 8.2) | Les 73 grilles reclassées sont listées et gardent leur identifiant ; une partie en cours sur l'une d'elles se rouvre intacte ; choix Classique / Long / Mélange à l'accueil, filtre de famille dans la bibliothèque |
| C1 | Au moins 30 nouvelles grilles ULTIME Classique, conditions inchangées | Stock ULTIME Classique d'au moins 30 grilles jamais jouées |

**Consignes pour Claude Code**

- Lire tout le document avant de commencer, puis proposer un découpage détaillé de l'étape en cours avant de coder.
- Ne pas passer à l'étape suivante sans validation de l'utilisateur.
- Signaler toute impossibilité ou tout écart par rapport au document au lieu de le contourner en silence.
- Expliquer brièvement les choix techniques importants ; l'utilisateur débute en développement.

## 14. Points ouverts

- [x] Rôle des icônes « bloc-notes » et « crayon » : précisé et intégré en section 7.
- [ ] Valider ou ajuster les pondérations et les seuils de la section 5 après le calibrage (étape 8).
- [ ] Revérifier le seuil de la famille « Long » (section 5.2) après 10 grilles « Long » terminées.
- [ ] Revérifier les alertes minimatch (et glob) quand l'outil PWA (vite-plugin-pwa ou workbox-build) acceptera minimatch 11 (section 12.1).
- [ ] Retirer l'exclusion de TypeScript 7 dans `.github/dependabot.yml` quand typescript-eslint l'acceptera (section 12.1).
- [x] Fixer la taille de la banque ULTIME d'après le temps de génération mesuré à l'étape 3 : 30 grilles, produites en environ 6 minutes.
- [x] Confirmer le fonctionnement du mode Somme (E4) et la refonte des cages virtuelles (E5) avant leur développement : confirmés le 12 novembre 2026 (interrupteur « cages | cases », règle « cases qui se voient deux à deux »).
- [ ] Choisir le nom de l'application et son icône.
- [ ] Créer un compte GitHub (gratuit), nécessaire à l'hébergement sur GitHub Pages, si tu n'en as pas déjà un.
- [ ] Décider si la génération de grilles directement sur l'iPad (option V1.1) est utile, une fois la banque en place.
- [ ] Choisir entre un dépôt public (GitHub Pages gratuit, adresse contenant le pseudonyme GitHub) et un dépôt privé (code caché : GitHub Pro payant, ou hébergeur gratuit comme Cloudflare Pages à vérifier).
- [ ] Créer le compte GitHub avec un pseudonyme et activer la double authentification avant le premier dépôt de code.

## Sources

- [Killer Sudoku! (Sarah Pierce) – App Store](https://apps.apple.com/app/id437747279)
- [Killer Sudoku by Logic Wiz – App Store](https://apps.apple.com/us/app/-/id1641151077)
- [Killer Sudoku + (James Gibbs) – App Store](https://apps.apple.com/us/app/killer-sudoku/id866856408)
- [SudokuWiki – Killer Sudoku Solver (liste des stratégies)](https://www.sudokuwiki.org/killersudoku.htm)
- [SudokuWiki – Grading Puzzles](https://www.sudokuwiki.org/Grading_Puzzles)
- [Murdoku expliqué – allthings.how](https://allthings.how/?p=30434)

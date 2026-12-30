# Évolutions demandées – 31 décembre 2026

Ces évolutions complètent `docs/evolutions-2026-11-12.md` (E1 à E5) et modifient le cahier des charges.
Avant de coder : intègre-les dans le cahier des charges (sections 7 et 9), propose un découpage, puis attends la validation.

Origine : une partie des erreurs comptées (limite de 3) vient de la saisie et non du raisonnement :
- frappe trop rapide (bon chiffre en tête, mauvaise touche) ;
- le joueur croit la calculatrice ouverte et ses chiffres s'inscrivent dans la grille ;
- note posée par inattention alors que le chiffre est déjà placé dans la même ligne, colonne, bloc ou cage.

---

## E6. Refuser les saisies impossibles

**Besoin** : ne pas pouvoir inscrire un chiffre, en note ou en définitif, qui figure déjà en chiffre définitif dans la même ligne, colonne, bloc ou cage.

**Règles**

1. **Notes** : si le chiffre est déjà placé en définitif dans la ligne, la colonne, le bloc ou la cage de la case, la note est refusée.
   - Avec une sélection multiple, la note est ajoutée aux seules cases qui l'autorisent.
2. **Chiffre définitif** : même règle. Le chiffre est refusé, la case reste inchangée, et **aucune erreur n'est comptée**.
3. **Retour visuel** : la case où le chiffre est déjà placé clignote brièvement (environ 0,5 s) pour montrer pourquoi la saisie est refusée. Pas de son, pas de fenêtre.
4. **Notes existantes** : le nettoyage automatique des notes reste actif par défaut. Placer un chiffre définitif retire immédiatement ce chiffre des notes de la ligne, de la colonne, du bloc et de la cage.
5. **Ce qui n'est pas bloqué** : un chiffre qui ne figure pas encore dans ces unités mais qui est faux par rapport à la solution reste autorisé. Il compte comme une erreur (E1).
6. **Réglages** : deux aides distinctes, désactivables entre deux parties, activées par défaut :
   - « Refuser une note déjà placée dans la ligne, la colonne, le bloc ou la cage » ;
   - « Refuser un chiffre déjà placé dans la ligne, la colonne, le bloc ou la cage ».
   Toutes deux sont désactivées par le préréglage puriste.

**Critères de recette**
- Une note 5 est refusée dans toute case dont la ligne, la colonne, le bloc ou la cage contient un 5 définitif. La case contenant le 5 clignote.
- Un chiffre définitif en double est refusé, et le compteur d'erreurs ne bouge pas.
- Un chiffre autorisé mais faux est accepté, affiché en rouge et compté comme erreur.
- Tests automatiques couvrant les quatre unités (ligne, colonne, bloc, cage) et la sélection multiple.

## E7. Rendre le mode calculatrice impossible à confondre

**Besoin** : savoir sans hésiter si les pavés écrivent dans la grille ou dans la calculatrice.

**Règles**

1. Quand la calculatrice est ouverte :
   - les deux pavés changent de couleur (teinte dédiée, nettement différente du mode grille) ;
   - un bandeau « CALCULATRICE » s'affiche au-dessus des pavés ;
   - la grille est légèrement grisée et ne réagit pas à la saisie.
2. Quand la calculatrice est fermée, les pavés retrouvent immédiatement leur apparence normale.
3. La calculatrice ne se ferme qu'à la demande du joueur (bouton « x » ou icône calculatrice), jamais automatiquement.
4. Toucher une case de la grille pendant que la calculatrice est ouverte n'écrit rien : la case est seulement sélectionnée, prête pour la fermeture de la calculatrice.

**Critères de recette**
- Pendant que la calculatrice est ouverte, aucune touche des pavés ne modifie la grille.
- L'état (grille ou calculatrice) est identifiable au premier coup d'œil, sans lire de texte en petit.

---

## Ordre de développement proposé

E7 d'abord (rapide, supprime une cause d'erreur), puis E6. Chaque évolution : tests, mise à jour du cahier des charges, commit séparé, vérification de confidentialité avant envoi sur GitHub.

# Fiche – Contrôle automatique des informations personnelles

Statut : validée le 31 décembre 2026

## 1. Besoin

Le dépôt est public. La règle « aucune information personnelle » (cahier des charges, section 12.1) repose aujourd'hui sur la seule relecture de Claude. Il faut un contrôle qui ne dépend pas de son attention et qui bloque **avant** la mise en ligne.

## 2. Fonctionnement

```
Commit sur l'ordinateur ──► contrôle 1 ──► bloqué si doute
        ↓
Envoi vers GitHub ────────► contrôle 2 ──► bloqué si doute
        ↓                                  (dernier arrêt avant publication)
GitHub ───────────────────► contrôle 3 ──► alerte et publication du
                                           site bloquée, mais le
                                           contenu est déjà public
```

Un seul script sert aux trois contrôles.

## 3. Règles

### P1 – Ce qui est bloqué

| Catégorie | Exemple fictif | Contrôle |
|---|---|---|
| Terme privé (nom, adresse, employeur…) | `Dupont` | liste privée (P2) |
| Adresse e-mail autre que « noreply » | `x@example.com` (domaine d'exemple, autorisé) | motif général |
| Chemin local | `C:\Users\...` avec un vrai nom, dossier d'un disque `D:` | motif général |
| Clé, jeton ou clé privée | `ghp_…`, `BEGIN PRIVATE KEY` | motif général |
| Fichier de sauvegarde, `rapports-locaux/`, `.env`, même ajouté de force | `sauvegardes/export.json` | nom du fichier |
| Image hors de `app/public/` | capture d'écran | nom du fichier |
| Auteur du commit sans adresse « noreply » | | identité Git |

Les adresses publiques d'auteurs de bibliothèques, que npm écrit dans `package-lock.json`, sont autorisées. Le contrôle porte sur les lignes ajoutées, les noms de fichiers, l'auteur et, au moment de l'envoi, les messages de tous les commits à publier. L'exemple `C:\Users\...` déjà présent dans le cahier des charges reste autorisé.

### P2 – La liste privée ne va jamais dans le dépôt

- Elle est dans `termes-prives.local`, à la racine du projet, un terme par ligne. `.gitignore` exclut déjà les fichiers `*.local`.
- Le joueur la remplit lui-même, sans la transmettre dans une discussion.
- Sur GitHub et dans l'environnement cloud, elle est fournie par une valeur secrète, `TERMES_PRIVES`.
- Aucune version codée (empreinte) n'est publiée : un nom court se retrouverait facilement par essais successifs.
- La comparaison ignore majuscules et accents, et porte sur des mots entiers pour limiter les fausses alertes.

### P3 – Le message de blocage ne révèle rien

Il indique le fichier, la ligne et la catégorie, **jamais le terme trouvé**. Les journaux de GitHub sont publics eux aussi.

### P4 – En cas de doute, on bloque

- Liste privée absente ou vide : commit et envoi bloqués, avec la marche à suivre.
- Sur GitHub, une proposition de Dependabot n'a pas accès à la valeur secrète : seuls les motifs généraux sont vérifiés, et le journal l'indique.
- Une fausse alerte se règle en corrigeant le texte ou le motif. Claude ne contourne jamais le contrôle (`--no-verify`) ; cette règle est ajoutée à `CLAUDE.md`.

### P5 – Technique

- Aucune nouvelle bibliothèque : un script dans `scripts/` et les « hooks » de Git, de petits programmes que Git lance seul avant un commit ou un envoi.
- Les hooks sont versionnés dans `.githooks/` et activés par `npm install`.

## 4. Critères de recette

| Id | Critère |
|---|---|
| CR-P1 | Un test automatique par catégorie de P1, avec des données fictives : chaque cas est bloqué. |
| CR-P2 | Un commit ordinaire passe en moins de 2 s. |
| CR-P3 | `termes-prives.local` n'apparaît pas dans `git status`, et son ajout forcé est bloqué. |
| CR-P4 | Le message de blocage ne contient pas le terme trouvé. |
| CR-P5 | Sans liste privée, le commit est refusé avec une explication en français. |
| CR-P6 | Un terme fictif placé dans un message de commit est bloqué à l'envoi. |
| CR-P7 | L'historique complet et les fichiers actuels passent le contrôle, ou chaque alerte est présentée au joueur, sans modifier l'historique. |
| CR-P8 | Essai du joueur sur son ordinateur : un fichier d'essai contenant un terme de sa liste est refusé. |

## 5. Limites

- Le contrôle ne lit pas le contenu des images et ne reconnaît pas une information absente de la liste.
- Il ne couvre pas le texte des pull requests ni les modifications faites sur le site de GitHub : la relecture reste nécessaire.
- Un hook peut être contourné volontairement : il protège de l'oubli, pas d'un acte délibéré.

## 6. À la charge du joueur

1. Remplir `termes-prives.local`.
2. Créer la valeur secrète `TERMES_PRIVES` sur GitHub (Settings → Secrets and variables → Actions) et dans l'environnement cloud.

La procédure est dans le README, section « Sécurité et confidentialité ».

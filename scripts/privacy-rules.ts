/**
 * Règles du contrôle de confidentialité (fiche docs/fiche-controle-confidentialite.md, règle P1).
 * Fonctions pures : elles renvoient la catégorie du problème, jamais le texte trouvé (règle P3).
 */

const PATTERNS: [category: string, pattern: RegExp][] = [
  // « C:\Users\... » reste autorisé : c'est l'exemple du cahier des charges, sans aucun nom.
  ['chemin local', /(?<![\p{L}\p{N}])[a-z]:[\\/]+(?!Users[\\/]+\.\.\.)[\p{L}\p{N}_]/iu],
  ['chemin local', /\/(?:Users|home)\/[\p{L}\p{N}_]/u],
  ['clé ou jeton', /\bgh[pousr]_[a-z0-9]{20,}|\bgithub_pat_\w{20,}|\bnpm_[a-z0-9]{36}/i],
  ['clé ou jeton', /\bsk-[\w-]{20,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{35}|\bxox[abprs]-[\w-]{10,}/],
  ['clé ou jeton', /-----BEGIN [A-Z ]*PRIVATE KEY/],
];

const EMAIL = /[\w.%+-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}/gi;
/** Adresses sans lien avec une personne : « noreply », signature de Dependabot, domaines d'exemple. */
const PUBLIC_EMAIL =
  /^(?:noreply@.+|.+@users\.noreply\.github\.com|support@github\.com|.+@example\.(?:com|org|net))$/i;
const GITHUB_NOREPLY = /^(?:.+@users\.noreply\.github\.com|noreply@github\.com)$/i;

const LOCAL_FILE =
  /(?:^|\/)(?:sauvegardes|rapports-locaux)\/|(?:^|\/)(?:\.env(?:\.[^/]*)?|killer-sudoku-sauvegarde[^/]*\.json|[^/]+\.sauvegarde\.json|[^/]+\.local)$/i;
const IMAGE = /\.(?:png|jpe?g|gif|webp|heic|heif|avif|bmp|tiff?|svg)$/i;

/** Sans accents ni majuscules. */
const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Un terme par ligne (ou séparés par « ; »). Renvoie null si la liste est vide. Les mots d'un même terme
 * peuvent être collés ou séparés par n'importe quel signe : « prénom nom » bloque aussi « prenom.nom ».
 */
export function parseTerms(list: string): RegExp | null {
  const terms = list
    .split(/[\n;]/)
    .map((term) =>
      normalize(term)
        .match(/[\p{L}\p{N}]+/gu)
        ?.join('[^\\p{L}\\p{N}]*'),
    )
    .filter((term) => term !== undefined);
  return terms.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${terms.join('|')})(?![\\p{L}\\p{N}])`, 'u') : null;
}

export const hasTerm = (text: string, terms: RegExp | null) => terms?.test(normalize(text)) ?? false;

/** Problèmes d'un texte : ligne ajoutée, message de commit, nom de fichier ou de branche. */
export function checkText(text: string, terms: RegExp | null): string[] {
  const found = PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([category]) => category);
  if ((text.match(EMAIL) ?? []).some((email) => !PUBLIC_EMAIL.test(email))) found.push('adresse e-mail');
  if (hasTerm(text, terms)) found.push('terme privé');
  return [...new Set(found)];
}

export function checkFileName(path: string, terms: RegExp | null): string[] {
  const found = checkText(path, terms);
  if (LOCAL_FILE.test(path)) found.push('fichier local ou sauvegarde');
  if (IMAGE.test(path) && !path.startsWith('app/public/')) found.push('image hors de app/public/');
  return found;
}

export function checkIdentity(name: string, email: string, terms: RegExp | null): string[] {
  const found = GITHUB_NOREPLY.test(email) ? [] : ['adresse autre que « noreply » de GitHub'];
  return hasTerm(`${name} ${email}`, terms) ? [...found, 'terme privé'] : found;
}

export interface AddedLine {
  commit: string;
  path: string;
  line: number;
  text: string;
}

/** Lignes ajoutées d'un diff Git produit avec -U0 ; « \x01 » en début de ligne annonce un commit. */
export function addedLines(diff: string): AddedLine[] {
  const added: AddedLine[] = [];
  let commit = '';
  let path = '';
  let line = 0;
  let toRemove = 0;
  let toAdd = 0;
  for (const row of diff.split('\n')) {
    // Les compteurs du bloc évitent de confondre une ligne ajoutée « ++ … » avec un en-tête « +++ ».
    if (toRemove > 0 && row.startsWith('-')) toRemove--;
    else if (toAdd > 0 && row.startsWith('+')) {
      added.push({ commit, path, line: line++, text: row.slice(1) });
      toAdd--;
    } else if (row.startsWith('\x01')) commit = row.slice(1);
    else if (row.startsWith('+++ ')) path = row.replace(/^\+\+\+ "?(?:b\/)?|"?\t?$/g, '');
    else {
      const hunk = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(row);
      if (!hunk) continue;
      toRemove = Number(hunk[1] ?? 1);
      line = Number(hunk[2]);
      toAdd = Number(hunk[3] ?? 1);
    }
  }
  return added;
}

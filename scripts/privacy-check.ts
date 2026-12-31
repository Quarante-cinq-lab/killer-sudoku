/**
 * Contrôle de confidentialité (fiche docs/fiche-controle-confidentialite.md). Lancé par Git et par GitHub :
 *   commit          fichiers préparés et identité Git (.githooks/pre-commit)
 *   push <dépôt>    tous les commits qui ne sont pas encore en ligne (.githooks/pre-push)
 *   history <réf.>  tout l'historique d'une référence (.github/workflows/deploy.yml)
 *
 * Le message de blocage ne cite jamais le texte trouvé : les journaux de GitHub sont publics.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addedLines, checkFileName, checkIdentity, checkText, hasTerm, parseTerms } from './privacy-rules';

const LIST = 'termes-prives.local';
const DIFF = ['-U0', '--text', '--no-color', '--no-renames', '--no-ext-diff', '--no-textconv'];
const PREFIXES = ['--src-prefix=a/', '--dst-prefix=b/'];

const git = (...args: string[]) =>
  execFileSync('git', ['-c', 'core.quotePath=false', ...args], { encoding: 'utf8', maxBuffer: 2 ** 29 });

/** Le fichier est lu dans le dossier principal du projet, même depuis un « worktree » Git. */
function loadTerms(): RegExp | null {
  const file = join(git('rev-parse', '--path-format=absolute', '--git-common-dir').trim(), '..', LIST);
  return parseTerms(process.env['TERMES_PRIVES'] || (existsSync(file) ? readFileSync(file, 'utf8') : ''));
}

const terms = loadTerms();
const problems = new Set<string>();
const report = (where: string, categories: string[]) =>
  categories.forEach((category) => problems.add(`${where} : ${category}`));
const showPath = (path: string) => (hasTerm(path, terms) ? '(nom de fichier masqué)' : path);

function checkFiles(names: string, diff: string) {
  for (const path of names.split('\0').filter(Boolean)) report(showPath(path), checkFileName(path, terms));
  for (const { commit, path, line, text } of addedLines(diff))
    report(
      `${showPath(path)}, ligne ${line}${commit && ` (commit ${commit})`}`,
      // package-lock.json est écrit par npm : il cite des adresses publiques d'auteurs de bibliothèques.
      checkText(text, terms).filter((found) => found !== 'adresse e-mail' || path !== 'package-lock.json'),
    );
}

function checkStaged() {
  for (const role of ['AUTHOR', 'COMMITTER']) {
    const [, name = '', email = ''] = /^(.*) <(.*)> /.exec(git('var', `GIT_${role}_IDENT`)) ?? [];
    report('Identité Git', checkIdentity(name, email, terms));
  }
  checkFiles(
    git('diff', '--cached', '--name-only', '-z', '--no-renames', '--diff-filter=d'),
    git('diff', '--cached', ...DIFF, ...PREFIXES),
  );
}

function checkCommits(...range: string[]) {
  const log = git('log', '-z', '--format=%h%x1f%an%x1f%ae%x1f%cn%x1f%ce%x1f%B', ...range, '--');
  for (const entry of log.split('\0').filter(Boolean)) {
    const [hash, author = '', authorEmail = '', committer = '', committerEmail = '', message = ''] =
      entry.split('\x1f');
    report(`Auteur du commit ${hash}`, checkIdentity(author, authorEmail, terms));
    report(`Auteur du commit ${hash}`, checkIdentity(committer, committerEmail, terms));
    report(`Message du commit ${hash}`, checkText(message, terms));
  }
  // « first-parent » : le contenu ajouté pendant une fusion est contrôlé lui aussi.
  const merges = '--diff-merges=first-parent';
  checkFiles(
    git('log', '-z', '--format=', '--name-only', '--no-renames', '--diff-filter=d', merges, ...range, '--'),
    git('log', '-p', '--format=%x01%h', ...DIFF, ...PREFIXES, merges, ...range, '--'),
  );
}

/** Git décrit l'envoi sur l'entrée standard : « réf. locale, commit local, réf. distante, commit distant ». */
function checkPush(remote: string) {
  const refs = readFileSync(0, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split(' '));
  const pushed = refs.filter(([, sha = '']) => !/^0+$/.test(sha)); // que des zéros : branche supprimée
  pushed.forEach(([, , ref = '']) => report('Nom de la branche', checkText(ref, terms)));
  const commits = pushed.map(([, sha = '']) => sha);
  if (commits.length) checkCommits(...commits, '--not', `--remotes=${remote}`);
}

const [mode, target = ''] = process.argv.slice(2);
if (!terms && process.env['SANS_LISTE'] !== 'true') {
  console.error(
    `Contrôle de confidentialité : bloqué, la liste des termes privés est absente ou vide.\n` +
      `Sur l'ordinateur : crée le fichier ${LIST} à la racine du projet, un terme par ligne.\n` +
      `Sur GitHub ou dans le cloud : crée la valeur secrète TERMES_PRIVES.`,
  );
  process.exit(1);
}
if (!terms) console.log('Liste privée non disponible : seuls les motifs généraux sont vérifiés.');

if (mode === 'commit') checkStaged();
else if (mode === 'push') checkPush(target);
else if (mode === 'history' && target) checkCommits(target);
else throw new Error('Usage : privacy-check.ts commit | push <dépôt> | history <référence>');

if (problems.size) {
  console.error(`Contrôle de confidentialité : bloqué, ${problems.size} problème(s).`);
  for (const problem of [...problems].slice(0, 50)) console.error(`- ${problem}`);
  console.error('Corrige le contenu signalé, sans contourner le contrôle.');
  process.exit(1);
}
console.log('Contrôle de confidentialité : rien à signaler.');

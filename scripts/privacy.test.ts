/**
 * Contrôle de confidentialité (critères CR-P1 à CR-P6 de la fiche). Données fictives, écrites en morceaux
 * pour que ce fichier passe lui-même le contrôle.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addedLines, checkFileName, checkIdentity, checkText, parseTerms } from './privacy-rules';

const terms = parseTerms('Zébulon Martinova\n\n Rue des Essais ;Kwyx');
const NOREPLY = '1+pseudo@users.noreply.github.com';

describe('règles de confidentialité (P1)', () => {
  it.each(['Zébulon Martinova', 'zebulon.martinova', 'ZEBULON_MARTINOVA', 'rue des essais', '(kwyx)'])(
    'bloque un terme privé, sans tenir compte des accents ni des majuscules : %s',
    (text) => expect(checkText(text, terms)).toEqual(['terme privé']),
  );
  it('compare des mots entiers', () => expect(checkText('kwyxien, Zébulon seul', terms)).toEqual([]));
  it('une liste vide ou sans mot est refusée', () => {
    expect(parseTerms('')).toBeNull();
    expect(parseTerms(' \r\n - ;')).toBeNull();
  });
  it('bloque une adresse e-mail, sauf « noreply » et exemples', () => {
    expect(checkText('écrire à x' + '@exemple.fr', terms)).toEqual(['adresse e-mail']);
    expect(checkText(`${NOREPLY} noreply@anthropic.com x@example.com vite@8.4.6`, terms)).toEqual([]);
  });
  it.each([
    'C:' + '\\Users\\dupont',
    'd:' + '\\\\Dossier',
    'C:' + '/Projets',
    '/Users' + '/dupont',
    '/home' + '/x',
  ])('bloque un chemin local : %s', (text) => expect(checkText(text, terms)).toEqual(['chemin local']));
  it('accepte l’exemple du cahier des charges et les adresses web', () =>
    expect(checkText('`C:\\Users\\...` https://github.com/users', terms)).toEqual([]));
  it.each([
    'ghp' + '_' + 'a1'.repeat(18),
    'sk-' + 'ant-api03-' + 'b2'.repeat(12),
    '-----BEGIN ' + 'RSA PRIVATE KEY',
  ])('bloque une clé ou un jeton (%#)', (text) => expect(checkText(text, terms)).toEqual(['clé ou jeton']));
  it.each([
    'sauvegardes/export.json',
    'rapports-locaux/c3.md',
    '.env',
    'app/.env.prod',
    'termes-prives.local',
  ])('bloque un fichier local : %s', (path) =>
    expect(checkFileName(path, terms)).toEqual(['fichier local ou sauvegarde']),
  );
  it('bloque une image hors de app/public/', () => {
    expect(checkFileName('docs/ecran.PNG', terms)).toEqual(['image hors de app/public/']);
    expect(checkFileName('app/public/icon-192.png', terms)).toEqual([]);
  });
  it('bloque une identité Git sans adresse « noreply » de GitHub', () => {
    expect(checkIdentity('pseudo', 'x' + '@exemple.fr', terms)).toHaveLength(1);
    expect(checkIdentity('Zébulon Martinova', NOREPLY, terms)).toEqual(['terme privé']);
    expect(checkIdentity('pseudo', NOREPLY, terms)).toEqual([]);
  });
  it('lit les lignes ajoutées d’un diff, même si elles ressemblent à un en-tête', () => {
    const diff = '\x01abc\n--- a/f.md\n+++ b/f.md\n@@ -1 +4,2 @@\n--- a/x\n+++ b/faux\n+fin';
    expect(addedLines(diff)).toEqual([
      { commit: 'abc', path: 'f.md', line: 4, text: '++ b/faux' },
      { commit: 'abc', path: 'f.md', line: 5, text: 'fin' },
    ]);
  });
});

describe('contrôle dans un vrai dépôt Git', () => {
  const script = join(import.meta.dirname, 'privacy-check.ts');
  const tsx = pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href;
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !/^(GIT_|TERMES_PRIVES$|SANS_LISTE$)/.test(key)),
  );
  let repo = '';

  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' }).trim();
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  };
  const check = (args: string[], input = '', extra = {}) => {
    const run = spawnSync(process.execPath, ['--import', tsx, script, ...args], {
      cwd: repo,
      env: { ...env, ...extra },
      input,
      encoding: 'utf8',
    });
    return { status: run.status, output: run.stdout + run.stderr };
  };

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'confidentialite-'));
    git('init', '-q');
    git('config', 'user.name', 'pseudo');
    git('config', 'user.email', NOREPLY);
    git('config', 'commit.gpgsign', 'false');
    write('termes-prives.local', 'Kwyx\n');
    write('note.md', 'bonjour\n');
    git('add', 'note.md');
  });
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  it('laisse passer un commit ordinaire', () => expect(check(['commit']).status).toBe(0));

  it('refuse le commit sans liste privée et explique quoi faire (CR-P5)', () => {
    rmSync(join(repo, 'termes-prives.local'));
    const { status, output } = check(['commit']);
    expect(status).toBe(1);
    expect(output).toContain('crée le fichier termes-prives.local');
    const dependabot = check(['commit'], '', { SANS_LISTE: 'true' });
    expect(dependabot.status).toBe(0);
    expect(dependabot.output).toContain('seuls les motifs généraux');
  });

  it('donne le fichier et la ligne, jamais le terme trouvé (CR-P4)', () => {
    write('note.md', 'bonjour\nde KWYX\n');
    write('docs/kwyx.md', 'rien\n');
    git('add', '.', ':!termes-prives.local');
    const { status, output } = check(['commit']);
    expect(status).toBe(1);
    expect(output).toContain('note.md, ligne 2 : terme privé');
    expect(output).toContain('(nom de fichier masqué) : terme privé');
    expect(output).not.toMatch(/kwyx/i);
  });

  it('accepte les adresses publiques de package-lock.json, mais pas un terme privé', () => {
    write('package-lock.json', 'x' + '@exemple.fr\n');
    git('add', 'package-lock.json');
    expect(check(['commit']).status).toBe(0);
    write('package-lock.json', 'kwyx\n');
    git('add', 'package-lock.json');
    expect(check(['commit']).output).toContain('package-lock.json, ligne 1 : terme privé');
  });

  it('bloque la liste privée ajoutée de force (CR-P3) et une mauvaise identité', () => {
    git('add', '-f', 'termes-prives.local');
    git('config', 'user.email', 'x' + '@exemple.fr');
    const { output } = check(['commit']);
    expect(output).toContain('termes-prives.local : fichier local');
    expect(output).toContain('Identité Git : adresse');
  });

  it('bloque à l’envoi un terme dans un message ou retiré depuis (CR-P6)', () => {
    git('commit', '-qm', 'Début');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    const push = () => check(['push', 'origin'], `refs/heads/x ${git('rev-parse', 'HEAD')} refs/heads/x 0\n`);
    expect(push().status).toBe(0);
    git('commit', '-q', '--allow-empty', '-m', 'Merci Kwyx');
    expect(push().output).toMatch(/Message du commit \w+ : terme privé/);
    git('commit', '-q', '--amend', '--allow-empty', '-m', 'Merci');
    write('note.md', 'Kwyx\n');
    git('commit', '-qam', 'Ajout');
    write('note.md', 'bonjour\n');
    git('commit', '-qam', 'Retrait');
    const { status, output } = push();
    expect(status).toBe(1);
    expect(output).toMatch(/note\.md, ligne 1 \(commit \w+\) : terme privé/);
  });

  it('contrôle le contenu ajouté pendant une fusion et ignore la suppression d’une branche', () => {
    git('commit', '-qm', 'Début');
    git('checkout', '-qb', 'autre');
    git('commit', '-q', '--allow-empty', '-m', 'Autre');
    git('checkout', '-q', '-');
    git('merge', '-q', '--no-ff', '--no-commit', 'autre');
    write('note.md', 'Kwyx\n');
    git('commit', '-qam', 'Fusion');
    expect(check(['history', 'HEAD']).output).toContain('note.md, ligne 1');
    expect(check(['push', 'origin'], `(delete) ${'0'.repeat(40)} refs/heads/x 1\n`).status).toBe(0);
  });
});

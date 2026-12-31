/**
 * Reclassement de la famille « Long » (règle C2 du calibrage, section 5.2).
 * Usage : npx tsx scripts/reclassify-long.ts [--dry-run]
 *
 * Note chaque grille de la banque avec le moteur actuel. Une grille que la règle classe désormais dans la
 * famille Long change de niveau et de fichier, en gardant son identifiant et son numéro (critère CR-C5) :
 * son niveau d'origine est enregistré. Toute autre différence de classement est signalée sans rien
 * modifier. Le script affiche la liste des grilles déplacées (rapport de changement, critère CR-C2).
 */
import { emptyBank } from '../engine/bank';
import { LEVELS, type Level } from '../engine/model';
import { ratePuzzle } from '../engine/rating';
import { ENGINE_VERSION } from '../engine/version';
import { loadBank, saveBank } from './bank-store';

const dryRun = process.argv.includes('--dry-run');
const banks = new Map(LEVELS.map((level) => [level, loadBank(level)]));
const moved: string[] = [];
const other: string[] = [];

for (const level of LEVELS) {
  const bank = banks.get(level) ?? emptyBank(level);
  for (const p of [...bank.puzzles]) {
    if (p.family === 'long') continue;
    const rating = ratePuzzle(p);
    if (!rating.long) {
      if (rating.level !== p.level) other.push(`${p.id} : ${p.level} → ${rating.level ?? 'écartée'}`);
      continue;
    }
    const to = rating.level as Level;
    bank.puzzles.splice(bank.puzzles.indexOf(p), 1);
    banks.get(to)?.puzzles.push({
      ...p,
      level: to,
      family: 'long',
      originLevel: p.originLevel ?? p.level,
      engineVersion: ENGINE_VERSION,
    });
    moved.push(p.id);
  }
}

console.log(`Grilles passées dans la famille Long : ${moved.length}`);
if (moved.length) console.log(moved.join(', '));
if (other.length) console.log(`Autres changements de niveau, non appliqués :\n${other.join('\n')}`);
if (dryRun) console.log('Essai seulement : rien n’a été enregistré.');
else if (moved.length) for (const bank of banks.values()) saveBank(bank);

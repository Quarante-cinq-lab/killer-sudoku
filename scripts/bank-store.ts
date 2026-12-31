/**
 * Lecture et écriture des fichiers de la banque : data/bank-<niveau>.json, et data/bank-<niveau>-long.json
 * pour les grilles de la famille « Long » (section 6.3).
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseBank, serializeBank, type Bank } from '../engine/bank';
import type { Level } from '../engine/model';

export const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url));

export function bankPath(level: Level, long = false): string {
  return `${DATA_DIR}bank-${level.toLowerCase()}${long ? '-long' : ''}.json`;
}

/** Charge toutes les grilles d'un niveau, des deux familles (vide si aucun fichier n'existe encore). */
export function loadBank(level: Level): Bank {
  const puzzles = [false, true].flatMap((long) => {
    const path = bankPath(level, long);
    if (!existsSync(path)) return [];
    const bank = parseBank(JSON.parse(readFileSync(path, 'utf8')));
    if (bank.level !== level) throw new Error(`${path} contient des grilles ${bank.level}.`);
    if (bank.puzzles.some((p) => (p.family === 'long') !== long))
      throw new Error(`${path} contient une grille de l'autre famille.`);
    return bank.puzzles;
  });
  return { version: 1, level, puzzles };
}

/**
 * Enregistre la banque, chaque famille dans son fichier. On écrit d'abord un fichier temporaire, puis on
 * le renomme : si le script est interrompu pendant l'écriture, l'ancien fichier reste intact.
 */
export function saveBank(bank: Bank): void {
  mkdirSync(DATA_DIR, { recursive: true });
  for (const long of [false, true]) {
    const path = bankPath(bank.level, long);
    const puzzles = bank.puzzles.filter((p) => (p.family === 'long') === long);
    if (long && puzzles.length === 0 && !existsSync(path)) continue;
    writeFileSync(`${path}.tmp`, serializeBank({ ...bank, puzzles }));
    renameSync(`${path}.tmp`, path);
  }
}

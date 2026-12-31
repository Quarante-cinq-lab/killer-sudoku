/**
 * Familles d'ULTIME (règle C2 du calibrage, sections 5.2, 8.1 et 8.2) : « Classique » et « Long ».
 * Un niveau a des familles dès qu'une de ses grilles est de la famille Long.
 */
import type { PuzzleRecord } from '../../engine/model';
import { TEXTS } from '../../texts/fr';

export const FAMILIES = ['classique', 'long'] as const;
export type Family = (typeof FAMILIES)[number];
/** Choix proposé à l'ouverture d'ULTIME. */
export type FamilyChoice = Family | 'melange';
export const FAMILY_CHOICES: readonly FamilyChoice[] = ['classique', 'long', 'melange'];

export const familyOf = (record: PuzzleRecord): Family => (record.family === 'long' ? 'long' : 'classique');

/** Vrai si les grilles de ce niveau se répartissent en familles. */
export const hasFamilies = (records: readonly PuzzleRecord[]): boolean => records.some((r) => r.family === 'long');

/**
 * Grilles parmi lesquelles « Nouvelle grille » tire, selon le choix de famille.
 * Mélange : la famille est tirée à pile ou face, puis la grille dans cette famille ; si une seule famille a
 * encore des grilles jamais jouées, c'est elle ; si aucune n'en a, toutes les grilles du niveau.
 */
export function familyPool(
  records: readonly PuzzleRecord[],
  choice: FamilyChoice,
  started: ReadonlySet<string>,
  random: () => number = Math.random,
): PuzzleRecord[] {
  if (choice !== 'melange') return records.filter((r) => familyOf(r) === choice);
  const open = FAMILIES.filter((f) => records.some((r) => familyOf(r) === f && !started.has(r.id)));
  if (open.length === 0) return [...records];
  const family = open.length === 1 ? open[0] : open[random() < 0.5 ? 0 : 1];
  return records.filter((r) => familyOf(r) === family);
}

/** Titre d'une grille : « Ultime #012 », « Ultime Long #012 » ou « Ultime (ex-Expert #225) ». */
export function puzzleTitle(record: PuzzleRecord): string {
  const T = TEXTS.game;
  const level = TEXTS.levels[record.level];
  if (record.originLevel) return T.titleFrom(level, TEXTS.levels[record.originLevel], record.number);
  if (record.family === 'long') return T.titleLong(level, record.number);
  return T.title(level, record.number);
}

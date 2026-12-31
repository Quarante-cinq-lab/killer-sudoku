import { describe, expect, it } from 'vitest';
import type { PuzzleRecord } from '../../engine/model';
import { BANKS, findPuzzle } from '../bank';
import { newGame } from '../game/state';
import type { SavedGame } from '../storage';
import { familyOf, familyPool, hasFamilies, puzzleTitle } from './families';
import { filterAndSort, historyEntry, libraryItems } from './history';
import { DEFAULT_SETTINGS, parseSettings } from './settings';

const ultime = BANKS.ULTIME;
const ids = (list: readonly PuzzleRecord[]) => new Set(list.map((p) => p.id));
const classique = ultime.filter((p) => familyOf(p) === 'classique');
const long = ultime.filter((p) => familyOf(p) === 'long');

describe('familles d’ULTIME (section 8.1)', () => {
  it('la banque livrée a 73 grilles Long, toutes ex-Expert, et seul ULTIME a des familles', () => {
    expect(long).toHaveLength(73);
    expect(long.every((p) => p.originLevel === 'EXPERT' && p.id.startsWith('EXP-'))).toBe(true);
    expect(classique.length).toBeGreaterThanOrEqual(30);
    expect(hasFamilies(ultime)).toBe(true);
    expect(hasFamilies(BANKS.EXPERT)).toBe(false);
  });

  it('Classique et Long tirent chacun dans leur famille', () => {
    expect(familyPool(ultime, 'classique', new Set())).toEqual(classique);
    expect(familyPool(ultime, 'long', new Set())).toEqual(long);
  });

  it('Mélange tire la famille à pile ou face', () => {
    expect(familyPool(ultime, 'melange', new Set(), () => 0.2)).toEqual(classique);
    expect(familyPool(ultime, 'melange', new Set(), () => 0.7)).toEqual(long);
  });

  it('Mélange prend l’autre famille quand l’une n’a plus de grille jamais jouée', () => {
    expect(familyPool(ultime, 'melange', ids(classique), () => 0.2)).toEqual(long);
    expect(familyPool(ultime, 'melange', ids(long), () => 0.7)).toEqual(classique);
    expect(familyPool(ultime, 'melange', ids(ultime))).toEqual(ultime);
  });

  it('le dernier choix est retenu dans les réglages', () => {
    expect(DEFAULT_SETTINGS.familyChoice).toBe('melange');
    expect(parseSettings({ familyChoice: 'long' }).familyChoice).toBe('long');
    expect(parseSettings({ familyChoice: 'inconnu' }).familyChoice).toBe('melange');
  });
});

describe('titres et bibliothèque', () => {
  it('donne le titre de chaque sorte de grille', () => {
    const [first] = classique;
    expect(puzzleTitle(first)).toBe(`Ultime #${String(first.number).padStart(3, '0')}`);
    expect(puzzleTitle({ ...first, family: 'long' })).toBe(`Ultime Long #${String(first.number).padStart(3, '0')}`);
    const moved = findPuzzle('EXP-0225');
    expect(moved && puzzleTitle(moved)).toBe('Ultime (ex-Expert #225)');
    expect(puzzleTitle(BANKS.EXPERT[0])).toMatch(/^Expert #\d{3}$/);
  });

  it('filtre ULTIME par famille, sans mêler les numéros ex-Expert aux autres', () => {
    const items = libraryItems(ultime, [], [], new Set());
    const base = { level: 'ULTIME' as const, status: null, favoritesOnly: false };
    expect(filterAndSort(items, { ...base, family: null }, 'numero')).toHaveLength(ultime.length);
    expect(filterAndSort(items, { ...base, family: 'long' }, 'numero').map((i) => i.record.id)).toEqual(
      long.map((p) => p.id),
    );
    const sorted = filterAndSort(items, { ...base, family: null }, 'numero').map((i) => i.record.id);
    expect(sorted.slice(0, long.length).every((id) => id.startsWith('EXP-'))).toBe(true);
  });
});

describe('partie commencée en EXPERT sur une grille reclassée (critère CR-C5)', () => {
  const game: SavedGame = {
    ...newGame('EXP-0077'),
    level: 'EXPERT',
    elapsedMs: 12 * 60_000,
    startedAt: '2026-12-28',
    updatedAt: Date.parse('2026-12-28'),
  };

  it('retrouve la grille, désormais ULTIME Long, avec les mêmes cases', () => {
    const record = findPuzzle(game.puzzleId);
    expect(record).toMatchObject({ level: 'ULTIME', family: 'long', originLevel: 'EXPERT', number: 77 });
    expect(record?.cages.flatMap((c) => c.cells)).toHaveLength(81);
    expect(libraryItems(ultime, [game], [], new Set()).find((i) => i.record.id === 'EXP-0077')?.status).toBe(
      'en_cours',
    );
  });

  it('reste comptée en EXPERT dans l’historique', () => {
    expect(historyEntry(game, 'terminee', game.elapsedMs).level).toBe('EXPERT');
  });
});

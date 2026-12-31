/** Saisies impossibles refusées (évolution E6, section 7.3). */
import { describe, expect, it } from 'vitest';
import { parseBank } from '../../engine/bank';
import { boxOf, cageIndexByCell, CELL_COUNT, colOf, parseSolution, rowOf } from '../../engine/model';
import hardBank from '../../data/bank-hard.json';
import {
  DEFAULT_AIDS,
  migrateGame,
  newGame,
  PURIST_AIDS,
  refusals,
  setAids,
  setDigit,
  toggleNote,
  type GameState,
} from './state';

const record = parseBank(hardBank).puzzles[0];
const solution = parseSolution(record.solution);
const cageOf = cageIndexByCell(record);
const fresh = (aids = DEFAULT_AIDS): GameState => newGame(record.id, aids, true);
const put = (s: GameState, cell: number, digit: number) => setDigit(s, record, [cell], digit, solution);

type Unit = 'ligne' | 'colonne' | 'bloc' | 'cage';
const UNIT_OF: Record<Unit, (c: number) => number> = {
  ligne: rowOf,
  colonne: colOf,
  bloc: boxOf,
  cage: (c) => cageOf[c],
};
const shared = (a: number, b: number) =>
  (Object.keys(UNIT_OF) as Unit[]).filter((u) => UNIT_OF[u](a) === UNIT_OF[u](b));

/** Deux cases qui ne partagent que cette unité (pour tester chaque unité séparément). */
function pairSharingOnly(unit: Unit): [number, number] {
  for (let a = 0; a < CELL_COUNT; a++) {
    for (let b = 0; b < CELL_COUNT; b++) {
      const common = shared(a, b);
      if (a !== b && common.length === 1 && common[0] === unit) return [a, b];
    }
  }
  throw new Error(`aucune paire pour : ${unit}`);
}

/** Une case qui ne voit pas la case donnée (aucune unité commune). */
const farFrom = (cell: number): number => {
  const far = [...Array(CELL_COUNT).keys()].find((c) => shared(c, cell).length === 0);
  if (far === undefined) throw new Error(`aucune case loin de ${cell}`);
  return far;
};

describe('refus des saisies impossibles (E6)', () => {
  for (const unit of Object.keys(UNIT_OF) as Unit[]) {
    describe(`chiffre déjà placé dans la ${unit}`, () => {
      const [a, b] = pairSharingOnly(unit);
      const d = solution[a];
      const placed = put(fresh(), a, d);

      it('la note est refusée, et la case du chiffre clignote', () => {
        expect(toggleNote(placed, record, [b], d)).toBe(placed);
        expect(refusals(placed, record, [b], d, 'note')).toEqual({ refused: [b], blockers: [a] });
      });

      it('le chiffre est refusé, la case reste inchangée et aucune erreur n’est comptée', () => {
        const withNote = toggleNote(placed, record, [b], (d % 9) + 1);
        const after = put(withNote, b, d);
        expect(after).toBe(withNote);
        expect(after.errors).toBe(0);
        expect(refusals(withNote, record, [b], d, 'digit').blockers).toEqual([a]);
      });
    });
  }

  it('sélection multiple : la note n’est ajoutée qu’aux cases qui l’autorisent', () => {
    const [a, b] = pairSharingOnly('ligne');
    const far = farFrom(a);
    const d = solution[a];
    const s = toggleNote(put(fresh(), a, d), record, [b, far], d);
    expect(s.notes[b]).toEqual([]);
    expect(s.notes[far]).toEqual([d]);
  });

  it('un chiffre autorisé mais faux est accepté et compté comme erreur', () => {
    const cell = 40;
    const wrong = (solution[cell] % 9) + 1;
    const s = put(fresh(), cell, wrong);
    expect(s.values[cell]).toBe(wrong);
    expect(s.errors).toBe(1);
  });

  it('un chiffre faux déjà posé bloque aussi le même chiffre ailleurs', () => {
    const [a, b] = pairSharingOnly('colonne');
    const wrong = solution[b];
    const s = put(fresh(), a, wrong);
    expect(s.errors).toBe(1);
    expect(put(s, b, wrong)).toBe(s);
  });

  it('retirer n’est jamais refusé : second appui sur le chiffre, note retirée', () => {
    const [a, b] = pairSharingOnly('bloc');
    const d = solution[a];
    // Note posée avant le chiffre, sans nettoyage automatique : elle reste, et on peut la retirer.
    let s = setAids(toggleNote(fresh(), record, [b], d), { ...DEFAULT_AIDS, autoCleanNotes: false });
    s = put(s, a, d);
    expect(s.notes[b]).toEqual([d]);
    expect(toggleNote(s, record, [b], d).notes[b]).toEqual([]);
    expect(put(s, a, d).values[a]).toBe(0);
  });

  it('aides désactivées : note et chiffre en double sont acceptés', () => {
    const [a, b] = pairSharingOnly('cage');
    const d = solution[a];
    const s = put(fresh({ ...DEFAULT_AIDS, refuseNotes: false, refuseDigits: false }), a, d);
    expect(toggleNote(s, record, [b], d).notes[b]).toEqual([d]);
    const doubled = put(s, b, d);
    expect(doubled.values[b]).toBe(d);
    expect(doubled.errors).toBe(1);
  });

  it('le nettoyage automatique retire le chiffre posé des notes de ses unités', () => {
    const [a, b] = pairSharingOnly('cage');
    const d = solution[a];
    const s = put(toggleNote(fresh(), record, [b], d), a, d);
    expect(s.notes[b]).toEqual([]);
  });
});

describe('réglage des refus (E6)', () => {
  it('activés par défaut, désactivés par le préréglage Puriste', () => {
    expect(DEFAULT_AIDS.refuseNotes && DEFAULT_AIDS.refuseDigits).toBe(true);
    expect(PURIST_AIDS.refuseNotes || PURIST_AIDS.refuseDigits).toBe(false);
  });

  it('fixés au début de la partie : « Aides de la partie » ne les change pas', () => {
    expect(setAids(fresh(), PURIST_AIDS).aids.refuseDigits).toBe(true);
    const purist = fresh(PURIST_AIDS);
    expect(setAids(purist, DEFAULT_AIDS).aids.refuseNotes).toBe(false);
  });

  it('une partie sauvegardée avant E6 reçoit les refus activés', () => {
    const { refuseNotes: _n, refuseDigits: _d, ...oldAids } = DEFAULT_AIDS;
    void _n;
    void _d;
    const game = migrateGame({ ...fresh(), version: 4, aids: oldAids });
    expect(game.aids.refuseNotes && game.aids.refuseDigits).toBe(true);
  });
});

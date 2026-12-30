import { describe, expect, it } from 'vitest';
import { padTarget, type DigitTarget } from './input';

const LAST: DigitTarget[] = ['grid', 'finder', 'calculator'];

describe('aiguillage des pavés (E7)', () => {
  it('écrit dans la grille seulement quand aucune fenêtre n’est ouverte', () => {
    for (const last of LAST) expect(padTarget(last, false, false)).toBe('grid');
  });

  it('calculatrice ouverte : les pavés ne vont jamais dans la grille', () => {
    for (const last of LAST) {
      expect(padTarget(last, true, false)).toBe('calculator');
      expect(padTarget(last, true, true)).not.toBe('grid');
    }
  });

  it('Combinaisons ouverte seule : les pavés vont dans Combinaisons', () => {
    for (const last of LAST) expect(padTarget(last, false, true)).toBe('finder');
  });

  it('les deux fenêtres ouvertes : la dernière touchée reçoit les chiffres', () => {
    expect(padTarget('calculator', true, true)).toBe('calculator');
    expect(padTarget('finder', true, true)).toBe('finder');
  });

  it('la fenêtre touchée en dernier est fermée : l’autre fenêtre ouverte prend le relais', () => {
    expect(padTarget('calculator', false, true)).toBe('finder');
    expect(padTarget('finder', true, false)).toBe('calculator');
  });
});

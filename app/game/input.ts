/**
 * Aiguillage des pavés (section 7.3, évolution E7) : les deux pavés écrivent dans la grille, ou dans la
 * fenêtre active (calculatrice ou Combinaisons) quand l'une d'elles est ouverte. Dans ce cas, la grille ne
 * reçoit plus aucune saisie.
 */

/** Où vont les pavés : dans la grille, ou dans le champ d'une fenêtre ouverte. */
export type DigitTarget = 'grid' | 'finder' | 'calculator';

/**
 * Cible des pavés : la dernière fenêtre touchée si elle est ouverte, sinon l'autre fenêtre ouverte,
 * sinon la grille.
 */
export function padTarget(lastTouched: DigitTarget, calcOpen: boolean, finderOpen: boolean): DigitTarget {
  if (lastTouched === 'calculator' && calcOpen) return 'calculator';
  if (finderOpen) return 'finder';
  if (calcOpen) return 'calculator';
  return 'grid';
}

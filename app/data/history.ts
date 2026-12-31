/**
 * Historique des parties, statut des grilles, statistiques et tri de la bibliothèque (sections 8 et 10).
 * Fonctions pures : elles travaillent sur des listes déjà chargées depuis la base.
 */
import { familyOf, type Family } from './families';
import type { Level, PuzzleRecord } from '../../engine/model';

/** Ressenti donné en fin de partie (section 5.4). */
export type Feeling = 'trop_facile' | 'bon_niveau' | 'trop_dur';

/** Une ligne d'historique : une partie terminée, abandonnée (recommencée avant la fin) ou perdue (3 erreurs). */
export interface HistoryEntry {
  id?: number;
  puzzleId: string;
  level: Level;
  /** Dates AAAA-MM-JJ. */
  startedAt: string;
  endedAt: string;
  outcome: 'terminee' | 'abandonnee' | 'perdue';
  durationMs: number;
  hints: number;
  checks: number;
  /** Erreurs commises (mode erreurs) ; absent dans les lignes enregistrées avant cette mesure. */
  errors?: number;
  feeling: Feeling | null;
}

/** Date du jour au format AAAA-MM-JJ, à l'heure de l'iPad (dates de début et de fin des parties). */
export const today = (): string => new Date().toLocaleDateString('sv-SE');

/** Ce qu'il faut savoir d'une partie pour écrire sa ligne d'historique. */
export interface EndedGame {
  puzzleId: string;
  level: Level;
  startedAt: string;
  hints: number;
  checks: number;
  errors: number;
}

/** Ligne d'historique d'une partie qui se termine : gagnée, perdue, ou abandonnée (recommencée avant la fin). */
export function historyEntry(
  game: EndedGame,
  outcome: HistoryEntry['outcome'],
  durationMs: number,
  endedAt: string = today(),
): HistoryEntry {
  return {
    puzzleId: game.puzzleId,
    level: game.level,
    startedAt: game.startedAt,
    endedAt,
    outcome,
    durationMs,
    hints: game.hints,
    checks: game.checks,
    errors: game.errors,
    feeling: null,
  };
}

/** Temps de jeu au-delà duquel une partie recommencée compte comme entamée, même sans aucune action. */
export const STARTED_AFTER_MS = 60_000;

/**
 * Une partie qu'on recommence avant la fin reste dans l'historique comme « abandonnée » si elle était
 * entamée : au moins une action, ou plus d'une minute de jeu.
 */
export function wasStarted(game: { undo: readonly unknown[] }, spentMs: number): boolean {
  return game.undo.length > 0 || spentMs > STARTED_AFTER_MS;
}

/** Ce qu'il faut savoir d'une partie en cours pour la bibliothèque. */
export interface GameSummary {
  puzzleId: string;
  completed: boolean;
  /** Partie arrêtée à 3 erreurs (absent dans les anciennes sauvegardes). */
  lost?: boolean;
  elapsedMs: number;
  updatedAt: number;
}

export type PuzzleStatus = 'jamais' | 'en_cours' | 'terminee' | 'perdue';

export interface LibraryItem {
  record: PuzzleRecord;
  status: PuzzleStatus;
  favorite: boolean;
  /** Temps de la partie en cours, s'il y en a une. */
  elapsedMs: number | null;
  /** Meilleur temps parmi les parties terminées. */
  bestMs: number | null;
  /** Date de la dernière partie (millisecondes), ou 0. */
  lastPlayed: number;
}

/** Statut et informations de chaque grille, pour la bibliothèque. */
export function libraryItems(
  records: readonly PuzzleRecord[],
  games: readonly GameSummary[],
  history: readonly HistoryEntry[],
  favorites: ReadonlySet<string>,
): LibraryItem[] {
  const gameOf = new Map(games.map((g) => [g.puzzleId, g]));
  const best = new Map<string, number>();
  const last = new Map<string, number>();
  for (const h of history) {
    if (h.outcome === 'terminee') best.set(h.puzzleId, Math.min(best.get(h.puzzleId) ?? Infinity, h.durationMs));
    last.set(h.puzzleId, Math.max(last.get(h.puzzleId) ?? 0, Date.parse(h.endedAt) || 0));
  }
  return records.map((record) => {
    const game = gameOf.get(record.id);
    const finished = best.has(record.id);
    const lost = game?.lost === true;
    const inProgress = game !== undefined && !game.completed && !lost;
    return {
      record,
      status: inProgress
        ? 'en_cours'
        : lost
          ? 'perdue'
          : finished || game?.completed
            ? 'terminee'
            : 'jamais',
      favorite: favorites.has(record.id),
      elapsedMs: inProgress ? game.elapsedMs : null,
      bestMs: best.get(record.id) ?? null,
      lastPlayed: Math.max(last.get(record.id) ?? 0, game?.updatedAt ?? 0),
    };
  });
}

export type LibrarySort = 'numero' | 'meilleur_temps' | 'derniere_partie' | 'score';

export interface LibraryFilter {
  level: Level | null;
  /** Famille d'ULTIME (section 8.2) ; null = toutes. */
  family: Family | null;
  status: PuzzleStatus | null;
  favoritesOnly: boolean;
}

/** Filtre et trie la bibliothèque (section 8.2). Les grilles sans meilleur temps vont à la fin. */
export function filterAndSort(items: readonly LibraryItem[], filter: LibraryFilter, sort: LibrarySort): LibraryItem[] {
  const kept = items.filter(
    (i) =>
      (filter.level === null || i.record.level === filter.level) &&
      (filter.family === null || familyOf(i.record) === filter.family) &&
      (filter.status === null || i.status === filter.status) &&
      (!filter.favoritesOnly || i.favorite),
  );
  const byNumber = (a: LibraryItem, b: LibraryItem): number =>
    // Une grille reclassée (« ex-Expert ») a sa propre numérotation : elle n'est pas mêlée aux autres.
    a.record.level === b.record.level && a.record.originLevel === b.record.originLevel
      ? a.record.number - b.record.number
      : a.record.id.localeCompare(b.record.id);
  const compare: Record<LibrarySort, (a: LibraryItem, b: LibraryItem) => number> = {
    numero: byNumber,
    meilleur_temps: (a, b) => (a.bestMs ?? Infinity) - (b.bestMs ?? Infinity) || byNumber(a, b),
    derniere_partie: (a, b) => b.lastPlayed - a.lastPlayed || byNumber(a, b),
    score: (a, b) => a.record.score - b.record.score || byNumber(a, b),
  };
  return [...kept].sort(compare[sort]);
}

export interface LevelStats {
  level: Level;
  finished: number;
  averageMs: number | null;
  medianMs: number | null;
  bestMs: number | null;
  /** Pourcentage de parties terminées sans indice (0 à 100). */
  withoutHintPercent: number | null;
  /** Nombre de parties terminées sans indice d'affilée, en partant de la plus récente. */
  streakWithoutHint: number;
  /** Parties perdues (3 erreurs). */
  lost: number;
  /** Nombre moyen d'erreurs par partie terminée. */
  averageErrors: number | null;
}

const finishedOf = (history: readonly HistoryEntry[], level: Level): HistoryEntry[] =>
  history
    .filter((h) => h.outcome === 'terminee' && h.level === level)
    .sort((a, b) => a.endedAt.localeCompare(b.endedAt) || (a.id ?? 0) - (b.id ?? 0));

/** Statistiques d'un niveau (section 10). */
export function levelStats(history: readonly HistoryEntry[], level: Level): LevelStats {
  const done = finishedOf(history, level);
  const times = done.map((h) => h.durationMs).sort((a, b) => a - b);
  const n = times.length;
  let streak = 0;
  for (let i = done.length - 1; i >= 0 && done[i].hints === 0; i--) streak++;
  return {
    level,
    finished: n,
    averageMs: n ? times.reduce((s, t) => s + t, 0) / n : null,
    medianMs: n ? (n % 2 ? times[(n - 1) / 2] : (times[n / 2 - 1] + times[n / 2]) / 2) : null,
    bestMs: n ? times[0] : null,
    withoutHintPercent: n ? Math.round((100 * done.filter((h) => h.hints === 0).length) / n) : null,
    streakWithoutHint: streak,
    lost: history.filter((h) => h.outcome === 'perdue' && h.level === level).length,
    averageErrors: n ? done.reduce((s, h) => s + (h.errors ?? 0), 0) / n : null,
  };
}

/** Temps moyen par mois (AAAA-MM) des parties terminées d'un niveau, dans l'ordre chronologique. */
export function monthlyAverages(
  history: readonly HistoryEntry[],
  level: Level,
): { month: string; averageMs: number; count: number }[] {
  const months = new Map<string, number[]>();
  for (const h of finishedOf(history, level)) {
    const month = h.endedAt.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), h.durationMs]);
  }
  return [...months]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, list]) => ({ month, averageMs: list.reduce((s, t) => s + t, 0) / list.length, count: list.length }));
}

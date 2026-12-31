/**
 * Rapport C3 du calibrage (fiche docs/fiche-calibrage-2026-12.md) : analyse des grilles jugées mal classées,
 * sans rien modifier (ni poids, ni banque).
 *
 * Usage : npx tsx scripts/c3-report.ts sauvegardes/export.json
 *
 * Produit dans rapports-locaux/c3/ (dossier exclu du dépôt : il contient des temps de jeu et des ressentis) :
 * - traces/<ID>.txt : la trace complète du solveur logique pour chaque grille étudiée ;
 * - donnees.md : le tableau comparatif des grilles étudiées, et les mêmes mesures pour toutes les grilles
 *   terminées de l'export, avec leurs corrélations avec le temps réel.
 *
 * L'export de sauvegarde et ces fichiers restent sur l'ordinateur (dossiers exclus du dépôt) : ils ne vont
 * jamais sur GitHub.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DIFFICULTY_CONFIG } from '../engine/difficulty';
import { createContext } from '../engine/logic/context';
import { describeStep } from '../engine/logic/describe';
import type { Group, Step } from '../engine/logic/types';
import { parseBank } from '../engine/bank';
import { LEVELS, type Level, type PuzzleRecord } from '../engine/model';
import { ratePuzzle } from '../engine/rating';
import { ENGINE_VERSION } from '../engine/version';
import { TEXTS } from '../texts/fr';

/**
 * Grilles signalées par le joueur (ressentis) : la liste reste en local, dans rapports-locaux/c3-grilles.json,
 * au format { "tropDures": ["EXP-0001", ...], "tropFaciles": [...] }.
 */
const LISTS = 'rapports-locaux/c3-grilles.json';
const { tropDures: TOO_HARD, tropFaciles: TOO_EASY } = JSON.parse(readFileSync(LISTS, 'utf8')) as {
  tropDures: string[];
  tropFaciles: string[];
};
const OUT = 'rapports-locaux/c3';

interface HistoryEntry {
  puzzleId: string;
  level: Level;
  outcome: 'terminee' | 'abandonnee' | 'perdue';
  durationMs: number;
  feeling: 'trop_facile' | 'bon_niveau' | 'trop_dur' | null;
  errors?: number;
}

const exportPath = process.argv[2];
if (!exportPath) {
  console.error('Indique l’export de sauvegarde : npx tsx scripts/c3-report.ts sauvegardes/export.json');
  process.exit(1);
}
const history = (JSON.parse(readFileSync(exportPath, 'utf8')) as { history: HistoryEntry[] }).history;

const records = new Map<string, PuzzleRecord>();
// Tous les fichiers de banque (y compris les grilles reclassées) : data/bank-*.json.
for (const file of readdirSync('data').filter((f) => /^bank-.*\.json$/.test(f))) {
  for (const p of parseBank(JSON.parse(readFileSync(`data/${file}`, 'utf8'))).puzzles) records.set(p.id, p);
}

const groupOf = new Map(DIFFICULTY_CONFIG.techniques.map((t) => [t.id, t.group]));
const pointsOf = new Map(DIFFICULTY_CONFIG.techniques.map((t) => [t.id, t.points]));
const isHard = (s: Step) => groupOf.get(s.technique) !== 'A';

/** Mesures d'une grille, calculées sur la résolution du solveur logique actuel. */
function measure(record: PuzzleRecord) {
  const rating = ratePuzzle(record);
  const steps = rating.steps;
  const pointsByGroup: Record<Group, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const s of steps) pointsByGroup[groupOf.get(s.technique) ?? 'A'] += pointsOf.get(s.technique) ?? 0;

  // Suites d'étapes difficiles : étapes B, C ou D consécutives, sans aucune déduction du groupe A possible
  // entre elles (le solveur revient toujours au groupe A dès qu'il le peut).
  let run = 0;
  let runPoints = 0;
  let longestRun = 0;
  let longestRunPoints = 0;
  let passages = 0;
  for (const s of steps) {
    if (isHard(s)) {
      if (run === 0) passages++;
      run++;
      runPoints += pointsOf.get(s.technique) ?? 0;
      longestRun = Math.max(longestRun, run);
      longestRunPoints = Math.max(longestRunPoints, runPoints);
    } else {
      run = 0;
      runPoints = 0;
    }
  }

  const firstHard = steps.findIndex(isHard);
  const placedBeforeFirstHard = new Set(
    steps.slice(0, firstHard < 0 ? steps.length : firstHard).flatMap((s) => s.placements.map((p) => p.cell)),
  ).size;

  // Règle des 45 du groupe B (innies/outies, comparaison) : zones de plusieurs lignes ou colonnes, et taille.
  const rule45 = steps.filter((s) => s.region && groupOf.get(s.technique) === 'B');
  const wide45 = rule45.filter(
    (s) => s.region && s.region.kind !== 'box' && s.region.to > s.region.from,
  ).length;
  const cells45 = rule45.length ? rule45.reduce((a, s) => a + s.cells.length, 0) / rule45.length : 0;

  // Ouverture : points des étapes difficiles avant que 10 cases soient posées.
  const placed = new Set<number>();
  let openingPoints = 0;
  for (const s of steps) {
    if (placed.size >= 10) break;
    if (isHard(s)) openingPoints += pointsOf.get(s.technique) ?? 0;
    for (const pl of s.placements) placed.add(pl.cell);
  }

  return {
    rating,
    storedScore: record.score,
    pointsByGroup,
    longestRun,
    longestRunPoints,
    passages,
    placedBeforeFirstHard,
    wide45,
    cells45,
    openingPoints,
  };
}
type Measure = ReturnType<typeof measure>;

/** Parties de l'export sur une grille : temps de la première partie terminée, ressenti, parties perdues. */
function played(id: string) {
  const entries = history.filter((h) => h.puzzleId === id);
  const done = entries.find((h) => h.outcome === 'terminee');
  return {
    minutes: done ? Math.round(done.durationMs / 60000) : null,
    feeling: done?.feeling ?? null,
    lost: entries.filter((h) => h.outcome === 'perdue').length,
    errors: done?.errors ?? null,
  };
}

const FEELING: Record<string, string> = {
  trop_facile: 'trop facile',
  bon_niveau: 'bon',
  trop_dur: 'trop dur',
};
const TECH = TEXTS.techniques as Record<string, string>;
const T = TEXTS.trace;

/** Techniques des groupes B, C et D, avec leur nombre d'étapes. */
const hardTechniques = (m: Measure) =>
  DIFFICULTY_CONFIG.techniques
    .filter((t) => t.group !== 'A' && m.rating.techniques[t.id])
    .map((t) => `${TECH[t.id]} ×${m.rating.techniques[t.id]} (${t.group})`)
    .join(', ') || '—';

function trace(id: string, record: PuzzleRecord, m: Measure): string {
  const ctx = createContext(record, DIFFICULTY_CONFIG.rule45MaxCells);
  const lines = [`Grille : ${id} (moteur ${ENGINE_VERSION})`, ''];
  m.rating.steps.forEach((step, i) => {
    const { name, where, effect } = describeStep(step, ctx);
    const group = groupOf.get(step.technique) ?? 'A';
    lines.push(`[${group}] ${T.line(i + 1, name, where, effect, pointsOf.get(step.technique) ?? 0)}`);
  });
  lines.push('', T.score(m.rating.score), T.entryPoints(m.rating.entryPoints), T.techniquesHeader);
  for (const t of DIFFICULTY_CONFIG.techniques) {
    const count = m.rating.techniques[t.id];
    if (count) lines.push(T.techniqueCount(TECH[t.id], count, count * t.points));
  }
  return lines.join('\n') + '\n';
}

// ---------- Grilles étudiées ----------

mkdirSync(`${OUT}/traces`, { recursive: true });
const studied = [
  ...TOO_HARD.map((id) => ({ id, verdict: 'trop dur' })),
  ...TOO_EASY.map((id) => ({ id, verdict: 'trop facile' })),
];
const rows: string[] = [];
const detailRows: string[] = [];
for (const { id, verdict } of studied) {
  const record = records.get(id);
  if (!record) throw new Error(`grille introuvable : ${id}`);
  const m = measure(record);
  const p = played(id);
  writeFileSync(`${OUT}/traces/${id}.txt`, trace(id, record, m));
  const g = m.rating.groups;
  rows.push(
    `| ${id} | ${verdict} | ${p.minutes ?? '—'} | ${p.lost} | ${m.rating.score} | ${g.A} / ${g.B} / ${g.C} / ${g.D} | ` +
      `${m.pointsByGroup.A} / ${m.pointsByGroup.B + m.pointsByGroup.C + m.pointsByGroup.D} | ${m.rating.entryPoints} | ` +
      `${m.passages} | ${m.longestRun} (${m.longestRunPoints} pts) | ${m.placedBeforeFirstHard} | ${m.openingPoints} | ${m.wide45} |`,
  );
  detailRows.push(`| ${id} | ${hardTechniques(m)} |`);
}

// ---------- Toutes les grilles terminées : corrélations avec le temps ----------

const finishedIds = [...new Set(history.filter((h) => h.outcome === 'terminee').map((h) => h.puzzleId))];
const finished = finishedIds
  .filter((id) => records.has(id))
  .map((id) => {
    const record = records.get(id) as PuzzleRecord;
    const m = measure(record);
    return { id, level: record.level, minutes: played(id).minutes as number, m };
  });

const FEATURES: [string, (m: Measure) => number][] = [
  ['score actuel (log)', (m) => Math.log(m.rating.score)],
  ['points du groupe A', (m) => m.pointsByGroup.A],
  [
    'points des groupes B, C, D (log)',
    (m) => Math.log(1 + m.pointsByGroup.B + m.pointsByGroup.C + m.pointsByGroup.D),
  ],
  ['nombre d’étapes', (m) => m.rating.steps.length],
  ['étapes B, C, D', (m) => m.rating.groups.B + m.rating.groups.C + m.rating.groups.D],
  ['passages difficiles', (m) => m.passages],
  ['plus longue suite difficile (étapes)', (m) => m.longestRun],
  ['plus longue suite difficile (points)', (m) => m.longestRunPoints],
  ['points d’entrée', (m) => m.rating.entryPoints],
  ['cases posées avant la 1re étape difficile', (m) => m.placedBeforeFirstHard],
  ['points difficiles avant 10 cases posées', (m) => m.openingPoints],
  ['règle des 45 sur plusieurs lignes ou colonnes', (m) => m.wide45],
  ['taille moyenne des zones de la règle des 45 (cases)', (m) => m.cells45],
];

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxx === 0 || syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy);
}

/** Écart à la moyenne de son niveau : la corrélation « à l'intérieur des niveaux ». */
function withinLevel(values: number[]): number[] {
  const means = new Map<Level, number>();
  for (const level of LEVELS) {
    const v = values.filter((_, i) => finished[i].level === level);
    if (v.length) means.set(level, v.reduce((a, b) => a + b, 0) / v.length);
  }
  return values.map((v, i) => v - (means.get(finished[i].level) ?? 0));
}

const logTime = finished.map((f) => Math.log(f.minutes));
const corrRows = FEATURES.map(([name, f]) => {
  const xs = finished.map((x) => f(x.m));
  const all = pearson(xs, logTime);
  const within = pearson(withinLevel(xs), withinLevel(logTime));
  const perLevel = LEVELS.map((level) => {
    const idx = finished.flatMap((f, i) => (f.level === level ? [i] : []));
    return pearson(
      idx.map((i) => xs[i]),
      idx.map((i) => logTime[i]),
    ).toFixed(2);
  });
  return `| ${name} | ${all.toFixed(2)} | ${within.toFixed(2)} | ${perLevel.join(' | ')} |`;
});

const allRows = finished
  .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.minutes - b.minutes)
  .map(({ id, minutes, m }) => {
    const p = played(id);
    const g = m.rating.groups;
    return (
      `| ${id} | ${minutes} | ${p.feeling ? FEELING[p.feeling] : '—'} | ${m.storedScore} | ${m.rating.score} | ` +
      `${g.A} / ${g.B} / ${g.C} / ${g.D} | ${m.pointsByGroup.A} / ${m.pointsByGroup.B + m.pointsByGroup.C + m.pointsByGroup.D} | ` +
      `${m.rating.entryPoints} | ${m.passages} | ${m.longestRun} (${m.longestRunPoints} pts) | ${m.placedBeforeFirstHard} | ${m.openingPoints} | ${m.wide45} |`
    );
  });

const HEAD =
  '| Grille | Avis | Temps (min) | Perdues | Score | Étapes A / B / C / D | Points A / B+C+D | Points d’entrée | ' +
  'Passages difficiles | Plus longue suite difficile | Cases posées avant la 1re étape difficile | Points difficiles avant 10 cases | Règle des 45 sur plusieurs lignes ou colonnes |\n' +
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|';
const HEAD_ALL =
  '| Grille | Temps (min) | Ressenti | Score banque | Score actuel | Étapes A / B / C / D | Points A / B+C+D | ' +
  'Points d’entrée | Passages difficiles | Plus longue suite difficile | Cases posées avant la 1re étape difficile | Points difficiles avant 10 cases | Règle des 45 sur plusieurs lignes ou colonnes |\n' +
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|';

writeFileSync(
  `${OUT}/donnees.md`,
  [
    `# Rapport C3 — données (moteur ${ENGINE_VERSION}, généré par scripts/c3-report.ts)`,
    '',
    'Temps : première partie terminée de la grille. Une « étape difficile » est une étape des groupes B, C ou D.',
    'Une suite difficile est une série d’étapes difficiles consécutives, sans aucune déduction du groupe A possible entre elles.',
    '',
    '## Grilles étudiées',
    '',
    HEAD,
    ...rows,
    '',
    '### Techniques des groupes B, C et D',
    '',
    '| Grille | Techniques (nombre d’étapes, groupe) |',
    '|---|---|',
    ...detailRows,
    '',
    `## Corrélation avec le logarithme du temps (${finished.length} grilles terminées)`,
    '',
    '« Tous niveaux » mélange les niveaux ; « dans le niveau » compare chaque grille à la moyenne de son niveau.',
    'Les colonnes par niveau ne portent que sur 10 grilles chacune : seules les valeurs au-delà de ±0,6 environ sortent du hasard.',
    '',
    `| Mesure | Tous niveaux | Dans le niveau | ${LEVELS.map((l) => TEXTS.levels[l]).join(' | ')} |`,
    '|---|---|---|---|---|---|---|---|',
    ...corrRows,
    '',
    '## Toutes les grilles terminées',
    '',
    HEAD_ALL,
    ...allRows,
    '',
  ].join('\n'),
);
console.log(`Rapport écrit dans ${OUT}/ (${studied.length} traces, ${finished.length} grilles terminées).`);

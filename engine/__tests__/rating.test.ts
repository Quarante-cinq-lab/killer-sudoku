import { describe, expect, it } from 'vitest';
import { DIFFICULTY_CONFIG, parseDifficultyConfig, type DifficultyConfig } from '../difficulty';
import { TECHNIQUE_IDS, type Group, type Step, type TechniqueId } from '../logic/types';
import { cageStats, classify, ratePuzzle, summarize, type CageStats, type Summary } from '../rating';
import rawConfig from '../difficulty.config.json';
import data from './fixtures/killer-fixtures.json';

const expertCages: CageStats = { minSize: 2, maxSize: 5, singleCell: 0, uniqueCombo: 3 };

function summary(groups: Partial<Record<Group, number>>, techniques: Record<string, number> = {}): Summary {
  return {
    solved: true,
    score: 300, // dans les intervalles HARD et EXPERT de la configuration livrée
    techniques,
    groups: { A: 0, B: 0, C: 0, D: 0, ...groups },
    hardestPoints: 10,
    wide45: 0,
  };
}

const withConfig = (change: (c: DifficultyConfig) => void): DifficultyConfig => {
  const copy = structuredClone(DIFFICULTY_CONFIG);
  change(copy);
  return copy;
};

describe('configuration de la difficulté', () => {
  it('donne un groupe et des points à chaque technique programmée', () => {
    expect(DIFFICULTY_CONFIG.techniques.map((t) => t.id).sort()).toEqual([...TECHNIQUE_IDS].sort());
  });

  it('essaie les techniques dans l’ordre des groupes : A, puis B, puis C, puis D', () => {
    const groups = DIFFICULTY_CONFIG.techniques.map((t) => t.group).join('');
    expect(groups).toMatch(/^A+B+C+D+$/);
  });

  it('refuse une technique inconnue ou un intervalle mal écrit', () => {
    const unknown = structuredClone(rawConfig) as unknown as Record<string, Record<string, unknown>>;
    unknown.techniques.teleportation = { group: 'A', points: 1 };
    expect(() => parseDifficultyConfig(unknown)).toThrow(/inconnue/);
    const badRange = structuredClone(rawConfig) as unknown as {
      levels: Record<string, Record<string, unknown>>;
    };
    badRange.levels.HARD.score = [1];
    expect(() => parseDifficultyConfig(badRange)).toThrow(/HARD.score/);
  });
});

describe('classement par niveau', () => {
  it('HARD : groupe A seulement, avec au moins 3 règles des 45', () => {
    const hardCages = { ...expertCages, minSize: 1, singleCell: 1 };
    expect(classify(summary({ A: 50 }, { rule45_single: 3 }), hardCages).level).toBe('HARD');
    expect(classify(summary({ A: 50 }, { rule45_single: 2 }), hardCages).rejection).toBe(
      'entre_deux_niveaux',
    );
  });

  it('EXPERT : au moins 2 étapes du groupe B ; une seule ne suffit pas', () => {
    expect(classify(summary({ A: 50, B: 2 }), expertCages).level).toBe('EXPERT');
    expect(classify(summary({ A: 50, B: 1 }), expertCages).rejection).toBe('entre_deux_niveaux');
  });

  it('niveaux supérieurs : le plus élevé l’emporte', () => {
    // Intervalles de score vides : on ne teste ici que les conditions sur les techniques.
    const config = withConfig((c) => {
      for (const level of ['DIABOLIQUE', 'EXTREME', 'ULTIME'] as const) c.levels[level].score = [null, null];
    });
    const fewUnique = { ...expertCages, uniqueCombo: 1 };
    expect(classify(summary({ B: 4, C: 2 }), fewUnique, config).level).toBe('DIABOLIQUE');
    expect(classify(summary({ C: 5 }), fewUnique, config).level).toBe('EXTREME');
    expect(classify(summary({ D: 1 }), fewUnique, config).level).toBe('EXTREME');
    expect(classify(summary({ D: 3 }), fewUnique, config).level).toBe('ULTIME');
  });

  it('ULTIME exige aussi un score parmi les plus élevés d’EXTRÊME', () => {
    const fewUnique = { ...expertCages, uniqueCombo: 1 };
    expect(classify({ ...summary({ D: 3 }), score: 1500 }, fewUnique).level).toBe('ULTIME');
    expect(classify({ ...summary({ D: 3 }), score: 800 }, fewUnique).rejection).toBe('score_hors_limites');
  });

  it('rejette une grille non résolue ou aux cages non conformes', () => {
    expect(classify({ ...summary({ B: 2 }), solved: false }, expertCages).rejection).toBe('non_resolue');
    const singles = { ...expertCages, minSize: 1, singleCell: 1 };
    expect(classify(summary({ B: 2 }), singles).rejection).toBe('cages_non_conformes');
    const tooManyUnique = { ...expertCages, uniqueCombo: 20 };
    expect(classify(summary({ B: 2 }), tooManyUnique).rejection).toBe('cages_non_conformes');
  });

  it('applique l’intervalle de score et la règle du goulot isolé', () => {
    const config = withConfig((c) => {
      c.levels.HARD.score = [100, 250];
      c.levels.EXPERT.score = [150, 400];
    });
    expect(classify({ ...summary({ B: 2 }), score: 120 }, expertCages, config).rejection).toBe(
      'score_hors_limites',
    );
    // 300 − 250 = 50 < 100 (minimum HARD) : la difficulté tient à une seule étape.
    expect(classify({ ...summary({ B: 2 }), hardestPoints: 250 }, expertCages, config).rejection).toBe(
      'goulot_isole',
    );
    expect(classify(summary({ B: 2 }), expertCages, config).level).toBe('EXPERT');
  });
});

describe('famille « Long » (règle C2, section 5.2)', () => {
  const step = (technique: TechniqueId, region?: Step['region']): Step => ({
    technique,
    placements: [],
    eliminations: [],
    cells: [],
    digits: 0,
    units: [],
    cages: [],
    ...(region ? { region } : {}),
  });

  it('compte les étapes B de règle des 45 sur plusieurs lignes ou plusieurs colonnes', () => {
    const steps = [
      step('innies_outies_multi', { kind: 'rows', from: 1, to: 3 }), // compte
      step('innies_outies_multi', { kind: 'cols', from: 4, to: 5 }), // compte
      step('innies_outies_multi', { kind: 'rows', from: 2, to: 2 }), // une seule ligne
      step('innies_outies_multi', { kind: 'box', from: 4, to: 4 }), // un bloc
      step('rule45_single', { kind: 'rows', from: 0, to: 2 }), // groupe A
      step('cage_splitting'), // pas de zone
    ];
    expect(summarize(steps, true).wide45).toBe(2);
  });

  it('une grille EXPERT qui atteint le seuil passe en ULTIME, famille Long', () => {
    expect(classify({ ...summary({ B: 6 }), wide45: 4 }, expertCages)).toEqual({
      level: 'ULTIME',
      long: true,
      rejection: null,
    });
  });

  it('juste en dessous du seuil, la grille reste EXPERT', () => {
    expect(classify({ ...summary({ B: 6 }), wide45: 3 }, expertCages)).toEqual({
      level: 'EXPERT',
      long: false,
      rejection: null,
    });
  });

  it('le seuil se règle dans la configuration', () => {
    const config = withConfig((c) => (c.longFamily.minWide45Steps = 3));
    expect(classify({ ...summary({ B: 6 }), wide45: 3 }, expertCages, config).long).toBe(true);
  });

  it('il faut d’abord remplir toutes les conditions d’EXPERT', () => {
    const tooHigh = { ...summary({ B: 6 }), wide45: 8, score: 700 };
    expect(classify(tooHigh, expertCages).rejection).toBe('score_hors_limites');
    const tooManyUnique = { ...expertCages, uniqueCombo: 7 };
    expect(classify({ ...summary({ B: 6 }), wide45: 8 }, tooManyUnique).rejection).toBe(
      'cages_non_conformes',
    );
  });

  it('ne touche pas aux autres niveaux', () => {
    const fewUnique = { ...expertCages, uniqueCombo: 1 };
    const config = withConfig((c) => {
      for (const level of Object.values(c.levels)) level.score = [null, null];
      c.bottleneck.enabled = false;
    });
    expect(classify({ ...summary({ B: 6, C: 2 }), wide45: 9 }, fewUnique, config)).toEqual({
      level: 'DIABOLIQUE',
      long: false,
      rejection: null,
    });
    expect(classify({ ...summary({ D: 3 }), wide45: 9 }, fewUnique, config).long).toBe(false);
  });

  it('refuse une règle mal écrite dans la configuration', () => {
    const bad = structuredClone(rawConfig) as unknown as Record<string, unknown>;
    bad.longFamily = { from: 'EXPERT', to: 'ULTIME' };
    expect(() => parseDifficultyConfig(bad)).toThrow(/longFamily/);
  });
});

describe('notation d’une grille', () => {
  const fixture = data.fixtures.find((f) => f.name === 'cages-moyennes-unique-2');

  it('additionne les points de chaque étape', () => {
    expect(fixture).toBeDefined();
    if (!fixture) return;
    const rating = ratePuzzle(fixture);
    const points = new Map(DIFFICULTY_CONFIG.techniques.map((t) => [t.id, t.points]));
    expect(rating.solved).toBe(true);
    expect(rating.score).toBe(rating.steps.reduce((s, step) => s + (points.get(step.technique) ?? 0), 0));
    expect(Object.values(rating.techniques).reduce((a, b) => a + b, 0)).toBe(rating.steps.length);
    expect(rating.entryPoints).toBeGreaterThan(0);
  });

  it('compte les cages d’une case et à combinaison unique', () => {
    const stats = cageStats({
      cages: [
        { sum: 3, cells: [0, 1] },
        { sum: 10, cells: [2, 3] },
        { sum: 5, cells: [4] },
      ],
    });
    expect(stats).toEqual({ minSize: 1, maxSize: 2, singleCell: 1, uniqueCombo: 2 });
  });

  it('refuse une grille mal formée', () => {
    expect(() => ratePuzzle({ cages: [{ sum: 3, cells: [0, 1] }] })).toThrow(/mal formée/);
  });
});

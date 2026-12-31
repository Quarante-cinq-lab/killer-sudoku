/**
 * Application : accueil, écran de jeu, bibliothèque, statistiques et réglages.
 * Les données (parties, historique, favoris, réglages) sont chargées depuis IndexedDB au démarrage, puis
 * relues à chaque retour à l'accueil ou à la bibliothèque.
 */
import { useEffect, useState } from 'react';
import { LEVELS, type Level, type PuzzleRecord } from '../engine/model';
import { ENGINE_VERSION } from '../engine/version';
import { TEXTS } from '../texts/fr';
import { BANKS, findPuzzle, readExtraBank, registerExtraPuzzles } from './bank';
import { applyAppearance, saveFile } from './data/appearance';
import { backupFileName, buildBackup, parseBackup } from './data/backup';
import { restoreExtraPuzzles } from './extras';
import {
  historyEntry,
  libraryItems,
  today,
  wasStarted,
  type HistoryEntry,
  type LibraryItem,
} from './data/history';
import { familyOf, familyPool, hasFamilies, puzzleTitle, type FamilyChoice } from './data/families';
import { DEFAULT_SETTINGS, type Settings } from './data/settings';
import { FamilyDialog } from './FamilyDialog';
import { formatTime } from './game/clock';
import { GameScreen } from './game/GameScreen';
import { newGame } from './game/state';
import { LibraryScreen } from './library/LibraryScreen';
import { SettingsScreen } from './settings/SettingsScreen';
import { StatsScreen } from './stats/StatsScreen';
import {
  addExtraPuzzles,
  addHistory,
  loadAll,
  loadCurrentId,
  loadFavorites,
  loadGames,
  loadHistory,
  loadSettings,
  replaceAll,
  requestPersistence,
  saveCurrentId,
  saveGame,
  saveSettings,
  setFavorite,
  type SavedGame,
} from './storage';

const H = TEXTS.home;

type Screen =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'home' }
  | { kind: 'library' }
  | { kind: 'stats' }
  | { kind: 'settings' }
  | { kind: 'game'; game: SavedGame; key: number };

/** Identifiant d'affichage : un nouvel écran de jeu repart de zéro à chaque ouverture. */
let screenCounter = 0;
const nextScreenKey = (): number => ++screenCounter;

const pickRandom = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Grilles jamais jouées et au total, pour chaque choix de famille. */
function familyCounts(records: readonly PuzzleRecord[], started: ReadonlySet<string>) {
  const count = (list: readonly PuzzleRecord[]) => ({
    unplayed: list.filter((p) => !started.has(p.id)).length,
    total: list.length,
  });
  return {
    classique: count(records.filter((p) => familyOf(p) === 'classique')),
    long: count(records.filter((p) => familyOf(p) === 'long')),
    melange: count(records),
  };
}

/** Nouvelle partie à zéro, avec les aides par défaut des réglages. */
function freshGame(puzzleId: string, level: Level, settings: Settings): SavedGame {
  return {
    ...newGame(puzzleId, settings.defaultAids, settings.errorMode),
    level,
    startedAt: today(),
    updatedAt: Date.now(),
  };
}

interface Data {
  games: SavedGame[];
  history: HistoryEntry[];
  favorites: Set<string>;
  currentId: string | null;
}

async function loadData(): Promise<Data> {
  const [games, history, favorites, currentId] = await Promise.all([
    loadGames(),
    loadHistory(),
    loadFavorites(),
    loadCurrentId(),
  ]);
  return { games, history, favorites, currentId };
}

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'loading' });
  const [data, setData] = useState<Data>({ games: [], history: [], favorites: new Set(), currentId: null });
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [notice, setNotice] = useState<string | null>(null);
  /** Niveau dont on choisit la famille (fenêtre ouverte), ou null. */
  const [familyLevel, setFamilyLevel] = useState<Level | null>(null);

  useEffect(() => {
    void requestPersistence();
    void (async () => {
      try {
        await restoreExtraPuzzles();
        const loaded = await loadSettings();
        applyAppearance(loaded);
        setSettings(loaded);
        setData(await loadData());
        setScreen({ kind: 'home' });
      } catch (error) {
        // Sans cela, l'application resterait bloquée sur « Chargement… » sans rien expliquer.
        setScreen({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
      }
    })();
  }, []);

  const open = (game: SavedGame) => {
    void saveCurrentId(game.puzzleId);
    setNotice(null);
    setScreen({ kind: 'game', game, key: nextScreenKey() });
  };

  const goTo = (kind: 'home' | 'library' | 'stats' | 'settings') => {
    void loadData().then((d) => {
      setData(d);
      setScreen({ kind });
    });
  };

  /** Ouvre une nouvelle partie à zéro sur une grille et l'enregistre. */
  const startFresh = async (puzzleId: string, level: Level) => {
    const game = freshGame(puzzleId, level, settings);
    await saveGame(game);
    open(game);
  };

  /**
   * Tire une grille jamais jouée du niveau ; sinon, rejoue la grille terminée il y a le plus longtemps.
   * Pour un niveau qui a des familles (ULTIME), le tirage se fait dans la famille choisie (section 8.1).
   */
  const newGrid = async (level: Level, choice: FamilyChoice = settings.familyChoice) => {
    const d = await loadData();
    const started = new Set([...d.games.map((g) => g.puzzleId), ...d.history.map((h) => h.puzzleId)]);
    const families = hasFamilies(BANKS[level]);
    const records = families ? familyPool(BANKS[level], choice, started) : BANKS[level];
    const unplayed = records.filter((p) => !started.has(p.id));
    if (unplayed.length > 0) return startFresh(pickRandom(unplayed).id, level);
    const items = libraryItems(records, d.games, d.history, d.favorites)
      .filter((i) => i.status !== 'en_cours')
      .sort((a, b) => a.lastPlayed - b.lastPlayed);
    if (items.length === 0) return;
    await startFresh(items[0].record.id, level);
    const name =
      families && choice !== 'melange' ? `${TEXTS.levels[level]} ${H.families[choice]}` : TEXTS.levels[level];
    setNotice(H.allPlayed(name));
  };

  /** Fenêtre de choix de la famille : le choix est retenu pour la fois suivante. */
  const playFamily = (level: Level, choice: FamilyChoice) => {
    setFamilyLevel(null);
    if (choice !== settings.familyChoice) changeSettings({ ...settings, familyChoice: choice });
    void newGrid(level, choice);
  };

  /** Bibliothèque : reprendre une partie en cours, sinon en commencer une (grille jamais jouée ou rejouée). */
  const play = (item: LibraryItem) => {
    const game = data.games.find((g) => g.puzzleId === item.record.id && !g.completed && !g.lost);
    if (game) open(game);
    else void startFresh(item.record.id, item.record.level);
  };

  /**
   * Bibliothèque : recommencer une grille. Une partie en cours entamée reste dans l'historique comme
   * abandonnée ; une partie perdue y est déjà.
   */
  const restart = async (item: LibraryItem) => {
    const game = data.games.find((g) => g.puzzleId === item.record.id && !g.completed && !g.lost);
    if (game && wasStarted(game, game.elapsedMs)) {
      await addHistory(historyEntry(game, 'abandonnee', game.elapsedMs));
    }
    await startFresh(item.record.id, item.record.level);
  };

  const toggleFavorite = (puzzleId: string) => {
    const favorite = !data.favorites.has(puzzleId);
    void setFavorite(puzzleId, favorite);
    const favorites = new Set(data.favorites);
    if (favorite) favorites.add(puzzleId);
    else favorites.delete(puzzleId);
    setData({ ...data, favorites });
  };

  const changeSettings = (next: Settings) => {
    setSettings(next);
    applyAppearance(next);
    void saveSettings(next);
  };

  /** Export de la sauvegarde : feuille de partage de l'iPad (Enregistrer dans Fichiers). */
  const exportBackup = async () => {
    const backup = buildBackup(await loadAll(), __APP_VERSION__, new Date().toISOString());
    await saveFile(backupFileName(today()), JSON.stringify(backup));
  };

  /** Import : vérifie le fichier, puis (après confirmation) remplace toute la sauvegarde. */
  const readBackup = (text: string) => {
    const backup = parseBackup(JSON.parse(text));
    return {
      games: backup.games.length,
      history: backup.history.length,
      apply: async () => {
        await replaceAll(backup);
        await restoreExtraPuzzles();
        const restored = await loadSettings();
        changeSettings(restored);
        setData(await loadData());
      },
    };
  };

  const importBank = async (text: string) => {
    const { added, skipped, rejected } = readExtraBank(JSON.parse(text));
    await addExtraPuzzles(added);
    registerExtraPuzzles(added);
    return { added: added.length, skipped, rejected };
  };

  if (screen.kind === 'loading') return <p className="loading">{H.loading}</p>;

  if (screen.kind === 'error') {
    return (
      <div className="home">
        <h1>{TEXTS.appName}</h1>
        <p className="notice">{H.startError(screen.message)}</p>
        <button type="button" className="primary" onClick={() => window.location.reload()}>
          {H.retry}
        </button>
      </div>
    );
  }

  if (screen.kind === 'stats') {
    return (
      <StatsScreen
        history={data.history}
        levels={LEVELS.filter((l) => BANKS[l].length > 0)}
        onBack={() => goTo('home')}
      />
    );
  }

  if (screen.kind === 'settings') {
    return (
      <SettingsScreen
        settings={settings}
        gridsPerLevel={Object.fromEntries(LEVELS.map((l) => [l, BANKS[l].length])) as Record<Level, number>}
        onChange={changeSettings}
        onExport={exportBackup}
        onReadBackup={readBackup}
        onImportBank={importBank}
        onBack={() => goTo('home')}
      />
    );
  }

  if (screen.kind === 'game') {
    const record = findPuzzle(screen.game.puzzleId);
    if (record) {
      return (
        <GameScreen
          key={screen.key}
          record={record}
          initial={screen.game}
          favorite={data.favorites.has(record.id)}
          notesLayout={settings.notesLayout}
          errorMode={settings.errorMode}
          onToggleFavorite={() => toggleFavorite(record.id)}
          onHome={() => goTo('home')}
          onNext={() => void newGrid(record.level)}
          onLibrary={() => goTo('library')}
        />
      );
    }
  }

  if (screen.kind === 'library') {
    const all = LEVELS.flatMap((level) => BANKS[level]);
    return (
      <LibraryScreen
        items={libraryItems(all, data.games, data.history, data.favorites)}
        history={data.history}
        onBack={() => goTo('home')}
        onPlay={play}
        onRestart={(item) => void restart(item)}
        onToggleFavorite={toggleFavorite}
      />
    );
  }

  const started = new Set([...data.games.map((g) => g.puzzleId), ...data.history.map((h) => h.puzzleId)]);
  const current = data.games.find((g) => g.puzzleId === data.currentId && !g.completed && !g.lost);
  const currentRecord = current && findPuzzle(current.puzzleId);

  return (
    <div className="home">
      <h1>{TEXTS.appName}</h1>
      {notice && <p className="notice">{notice}</p>}
      {current && currentRecord && (
        <button type="button" className="resume primary" onClick={() => open(current)}>
          <strong>{H.resume}</strong>
          <span>{H.resumeDetail(puzzleTitle(currentRecord), formatTime(current.elapsedMs))}</span>
        </button>
      )}
      <h2>{H.newGrid}</h2>
      <div className="level-tiles">
        {LEVELS.map((level) => {
          const total = BANKS[level].length;
          const unplayed = BANKS[level].filter((p) => !started.has(p.id)).length;
          return (
            <button
              key={level}
              type="button"
              className="level-tile"
              disabled={total === 0}
              onClick={() => (hasFamilies(BANKS[level]) ? setFamilyLevel(level) : void newGrid(level))}
            >
              <strong>{TEXTS.levels[level]}</strong>
              <span>{total === 0 ? H.unavailable : H.unplayed(unplayed)}</span>
            </button>
          );
        })}
      </div>
      {familyLevel && (
        <FamilyDialog
          level={TEXTS.levels[familyLevel]}
          initial={settings.familyChoice}
          counts={familyCounts(BANKS[familyLevel], started)}
          onPlay={(choice) => playFamily(familyLevel, choice)}
          onCancel={() => setFamilyLevel(null)}
        />
      )}
      <div className="home-links">
        <button type="button" onClick={() => goTo('library')}>
          {H.library}
        </button>
        <button type="button" onClick={() => goTo('stats')}>
          {H.stats}
        </button>
        <button type="button" onClick={() => goTo('settings')}>
          {H.settings}
        </button>
      </div>
      <footer className="legal">
        <p>{H.legal}</p>
        <p>{H.version(__APP_VERSION__, ENGINE_VERSION)}</p>
      </footer>
    </div>
  );
}

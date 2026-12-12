import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import {
  getPlayerBestForGrid,
  subscribeTopPlayers,
  subscribeTopRuns,
  type HighScoreEntry,
  type PlayerProfile,
} from '../firebase/leaderboard';
import type { GridSize } from '../game/engine';
import type { Language, Translations } from '../i18n/translations';
import { getLocale } from '../i18n/translations';

interface LeaderboardPanelProps {
  gridSize: GridSize;
  activePlayer: PlayerProfile | null;
  lang: Language;
  t: Translations;
}

type LeaderboardTab = 'players' | 'runs';

export function LeaderboardPanel({
  gridSize,
  activePlayer,
  lang,
  t,
}: LeaderboardPanelProps) {
  const [tab, setTab] = useState<LeaderboardTab>('players');
  const [topPlayers, setTopPlayers] = useState<PlayerProfile[]>([]);
  const [topRuns, setTopRuns] = useState<HighScoreEntry[]>([]);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
    const unsubPlayers = subscribeTopPlayers(
      gridSize,
      (rows) => {
        setTopPlayers(rows);
        setHasError(false);
      },
      () => setHasError(true)
    );
    const unsubRuns = subscribeTopRuns(
      gridSize,
      (rows) => {
        setTopRuns(rows);
        setHasError(false);
      },
      () => setHasError(true)
    );

    return () => {
      unsubPlayers();
      unsubRuns();
    };
  }, [gridSize]);

  const locale = getLocale(lang);

  return (
    <section
      aria-label={t.leaderboardTitle}
      className="mt-8 w-full rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-[#1B1E25]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <h2 className="font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            {t.leaderboardTitle} · {gridSize}×{gridSize}
          </h2>
        </div>

        <div
          className="flex items-center gap-1 rounded-xl bg-[#EAE7E0] p-1 dark:bg-[#111317]"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'players'}
            onClick={() => setTab('players')}
            className={`min-h-[34px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              tab === 'players'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            {t.leaderboardTopPlayers}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'runs'}
            onClick={() => setTab('runs')}
            className={`min-h-[34px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              tab === 'runs'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            {t.leaderboardRecentRuns}
          </button>
        </div>
      </div>

      {hasError ? (
        <p className="mt-4 py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
          {t.offlineOrError}
        </p>
      ) : tab === 'players' ? (
        topPlayers.length === 0 ? (
          <p className="mt-4 py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
            {t.leaderboardEmpty}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200/80 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  <th className="w-10 pb-2.5 font-medium">{t.rankHeader}</th>
                  <th className="pb-2.5 font-medium">{t.playerHeader}</th>
                  <th className="pb-2.5 text-right font-medium">
                    {t.detailsHeader}
                  </th>
                  <th className="pb-2.5 text-right font-medium">
                    {t.scoreHeader}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {topPlayers.map((player, index) => {
                  const isActive = activePlayer?.id === player.id;
                  const best = getPlayerBestForGrid(player, gridSize);
                  return (
                    <tr
                      key={player.id}
                      className={
                        isActive
                          ? 'bg-amber-50/60 dark:bg-amber-950/20'
                          : undefined
                      }
                    >
                      <td className="font-mono-num py-2.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                        {index + 1}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                        <span>{player.displayName}</span>
                        {isActive && (
                          <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-400">
                            · {t.youIndicator}
                          </span>
                        )}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right text-xs text-zinc-500 dark:text-zinc-400">
                        {t.gamesCount(player.gamesPlayed)}
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-bold text-zinc-900 dark:text-zinc-50">
                        {best.toLocaleString(locale)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : topRuns.length === 0 ? (
        <p className="mt-4 py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
          {t.leaderboardEmpty}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200/80 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="w-10 pb-2.5 font-medium">{t.rankHeader}</th>
                <th className="pb-2.5 font-medium">{t.playerHeader}</th>
                <th className="pb-2.5 text-right font-medium">
                  {t.detailsHeader}
                </th>
                <th className="pb-2.5 text-right font-medium">
                  {t.scoreHeader}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {topRuns.map((run, index) => {
                const isActive = activePlayer?.id === run.playerId;
                return (
                  <tr
                    key={run.id}
                    className={
                      isActive
                        ? 'bg-amber-50/60 dark:bg-amber-950/20'
                        : undefined
                    }
                  >
                    <td className="font-mono-num py-2.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      {index + 1}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                      <span>{run.playerName}</span>
                      {isActive && (
                        <span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-400">
                          · {t.youIndicator}
                        </span>
                      )}
                    </td>
                    <td className="font-mono-num py-2.5 pr-4 text-right text-xs text-zinc-500 dark:text-zinc-400">
                      {run.maxTile} · {run.moves}{' '}
                      {run.moves <= 1 ? t.moveSingular : t.movePlural}
                    </td>
                    <td className="font-mono-num py-2.5 text-right font-bold text-zinc-900 dark:text-zinc-50">
                      {run.score.toLocaleString(locale)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

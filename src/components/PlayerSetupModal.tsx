import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Search, ShieldAlert, UserCheck, UserPlus, X } from 'lucide-react';
import {
  createOrResumePlayer,
  fetchRecentPlayers,
  getPlayerBestForGrid,
  isValidNickname,
  sanitizeNickname,
  searchPlayersByPrefix,
  type PlayerProfile,
} from '../firebase/leaderboard';
import type { GridSize } from '../game/engine';
import type { Language, Translations } from '../i18n/translations';
import { getLocale } from '../i18n/translations';

const LANGUAGES: Language[] = ['fr', 'en', 'de'];

interface PlayerSetupModalProps {
  isOpen: boolean;
  canClose: boolean;
  activePlayer: PlayerProfile | null;
  gridSize: GridSize;
  lang: Language;
  t: Translations;
  onChangeLanguage: (lang: Language) => void;
  onSelectPlayer: (player: PlayerProfile) => void;
  onClose: () => void;
}

export function PlayerSetupModal({
  isOpen,
  canClose,
  activePlayer,
  gridSize,
  lang,
  t,
  onChangeLanguage,
  onSelectPlayer,
  onClose,
}: PlayerSetupModalProps) {
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState<PlayerProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setQueryText('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const cleaned = sanitizeNickname(queryText);
        const list = cleaned
          ? await searchPlayersByPrefix(cleaned)
          : await fetchRecentPlayers();
        if (!cancelled) {
          setResults(list);
          setErrorMessage(null);
        }
      } catch {
        if (!cancelled) {
          setErrorMessage(t.offlineOrError);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, queryText, t.offlineOrError]);

  const sanitizedInput = useMemo(
    () => sanitizeNickname(queryText),
    [queryText]
  );

  const exactMatch = useMemo(() => {
    const lower = sanitizedInput.toLowerCase();
    if (!lower) return null;
    return results.find((p) => p.nameLower === lower) ?? null;
  }, [results, sanitizedInput]);

  const filteredResults = useMemo(() => {
    const lower = sanitizedInput.toLowerCase();
    if (!lower) return results.slice(0, 8);
    return results
      .filter((p) => p.nameLower.includes(lower))
      .slice(0, 8);
  }, [results, sanitizedInput]);

  const inputIsValid = isValidNickname(sanitizedInput);
  const locale = getLocale(lang);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!inputIsValid || submitting) return;

    if (exactMatch) {
      onSelectPlayer(exactMatch);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const { player } = await createOrResumePlayer(sanitizedInput);
      onSelectPlayer(player);
    } catch {
      setErrorMessage(t.offlineOrError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="animate-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-setup-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#171920]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div
            className="flex items-center gap-1 rounded-xl bg-[#EAE7E0] p-1 dark:bg-[#111317]"
            role="group"
            aria-label="Language"
          >
            {LANGUAGES.map((langCode) => {
              const isActive = lang === langCode;
              return (
                <button
                  key={langCode}
                  type="button"
                  onClick={() => onChangeLanguage(langCode)}
                  aria-pressed={isActive}
                  className={`min-h-[30px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-0.5 text-xs font-semibold uppercase transition-colors ${
                    isActive
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {langCode}
                </button>
              );
            })}
          </div>

          {canClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeLabel}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div>
          <h2
            id="player-setup-title"
            className="font-display text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50"
          >
            {t.playerSetupTitle}
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {t.playerSetupSubtitle}
          </p>
        </div>

        {/* Clear Datenschutz / Privacy Notice */}
        <div className="mt-4 rounded-xl border border-amber-300/80 bg-amber-50/90 p-3.5 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-100">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <div className="text-xs leading-relaxed">
              <div className="font-semibold text-amber-900 dark:text-amber-300">
                {t.privacyBadge}
              </div>
              <p className="mt-0.5">{t.privacyNotice}</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4">
          <label
            htmlFor="player-search-input"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
          >
            {t.searchOrCreateLabel}
          </label>
          <div className="relative mt-1.5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              id="player-search-input"
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              maxLength={20}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-xl border border-zinc-300 bg-[#F8F7F4] py-2.5 pr-4 pl-10 text-sm font-medium text-zinc-900 caret-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:text-zinc-950 focus:outline-none dark:border-zinc-700 dark:bg-[#111317] dark:text-zinc-100 dark:caret-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:bg-[#111317] dark:focus:text-white"
            />
          </div>
          <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            {t.nameValidationHint}
          </p>

          {exactMatch && (
            <div className="mt-3 rounded-xl border border-emerald-300/70 bg-emerald-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200">
              {t.resumeExistingNotice(exactMatch.displayName)}
            </div>
          )}

          {errorMessage && (
            <div className="mt-3 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={!inputIsValid || submitting}
            className="mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-zinc-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            {exactMatch ? (
              <>
                <UserCheck className="h-4 w-4 shrink-0" />
                {t.resumeButton}
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4 shrink-0" />
                {t.createAndStartButton}
              </>
            )}
          </button>
        </form>

        {/* Existing players quick-select / search results */}
        <div className="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            <span>{t.existingPlayersTitle}</span>
            {loading && <span className="font-normal">{t.loadingPlayers}</span>}
          </div>

          <div className="mt-2.5 max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
            {!loading && filteredResults.length === 0 ? (
              <p className="py-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {t.noMatchingPlayers}
              </p>
            ) : (
              filteredResults.map((player) => {
                const best = getPlayerBestForGrid(player, gridSize);
                const isCurrent = activePlayer?.id === player.id;
                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => onSelectPlayer(player)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors duration-150 ${
                      isCurrent
                        ? 'border-zinc-900 bg-zinc-100/80 dark:border-zinc-300 dark:bg-zinc-800/80'
                        : 'border-zinc-200/80 bg-[#F8F7F4] hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#111317] dark:hover:border-zinc-700 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {player.displayName}
                      </div>
                      <div className="font-mono-num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        {best.toLocaleString(locale)} {t.pts} ·{' '}
                        {t.gamesCount(player.gamesPlayed)}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {t.resumeShort}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

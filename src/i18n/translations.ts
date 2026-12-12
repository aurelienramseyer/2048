export type Language = 'fr' | 'en' | 'de';

export interface Translations {
  appSubtitle: string;
  soundMute: string;
  soundUnmute: string;
  themeLight: string;
  themeDark: string;
  score: string;
  best: string;
  moveSingular: string;
  movePlural: string;
  maxTile: string;
  gridLabel: string;
  formatLabel: string;
  newGame: string;
  undo: string;
  undoHint: string;
  saveScore: string;
  scoreSaved: string;
  savingScore: string;
  desktopInstructions: string;
  mobileInstructions: string;
  victoryTitle: string;
  victorySummary: (score: number, moves: number) => string;
  continuePlaying: string;
  gameOverTitle: string;
  pts: string;
  playAgain: string;
  // Player gate & search
  currentPlayerLabel: string;
  switchPlayer: string;
  playerSetupTitle: string;
  playerSetupSubtitle: string;
  privacyBadge: string;
  privacyNotice: string;
  searchOrCreateLabel: string;
  searchPlaceholder: string;
  nameValidationHint: string;
  existingPlayersTitle: string;
  noMatchingPlayers: string;
  resumeExistingNotice: (name: string) => string;
  resumeButton: string;
  resumeShort: string;
  closeLabel: string;
  createAndStartButton: string;
  playerStatsLine: (best: number, games: number) => string;
  loadingPlayers: string;
  // Leaderboard
  leaderboardTitle: string;
  leaderboardTopPlayers: string;
  leaderboardRecentRuns: string;
  leaderboardEmpty: string;
  rankHeader: string;
  playerHeader: string;
  scoreHeader: string;
  detailsHeader: string;
  gamesCount: (count: number) => string;
  youIndicator: string;
  offlineOrError: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  fr: {
    appSubtitle: 'Fusionnez les tuiles jusqu’à 2048.',
    soundMute: 'Couper les sons',
    soundUnmute: 'Activer les sons',
    themeLight: 'Passer au thème clair',
    themeDark: 'Passer au thème sombre',
    score: 'Score',
    best: 'Record',
    moveSingular: 'coup',
    movePlural: 'coups',
    maxTile: 'Tuile max',
    gridLabel: 'Grille',
    formatLabel: 'Format',
    newGame: 'Nouvelle partie',
    undo: 'Annuler',
    undoHint: 'Annuler le dernier coup (Ctrl+Z ou U)',
    saveScore: 'Enregistrer le score',
    scoreSaved: 'Score enregistré',
    savingScore: 'Enregistrement...',
    desktopInstructions:
      'Déplacez les tuiles avec les flèches du clavier, ZQSD ou en glissant sur le plateau. Appuyez sur U ou Ctrl+Z pour annuler.',
    mobileInstructions:
      'Glissez sur le plateau ou utilisez les flèches pour fusionner les tuiles.',
    victoryTitle: '2048 atteint',
    victorySummary: (score, moves) =>
      `Score de ${score.toLocaleString('fr-FR')} points en ${moves} coups.`,
    continuePlaying: 'Continuer',
    gameOverTitle: 'Partie terminée',
    pts: 'pts',
    playAgain: 'Rejouer',
    currentPlayerLabel: 'Joueur actif',
    switchPlayer: 'Changer de joueur',
    playerSetupTitle: 'Choisissez votre pseudo',
    playerSetupSubtitle:
      'Saisissez ou recherchez votre nom de joueur avant de commencer la partie.',
    privacyBadge: 'Confidentialité · Datenschutz (DE)',
    privacyNotice:
      'Ne saisissez jamais votre vrai nom, prénom ou donnée personnelle (conformément au RGPD / Datenschutz en Allemagne). Utilisez uniquement un pseudonyme.',
    searchOrCreateLabel: 'Rechercher ou créer un pseudo',
    searchPlaceholder: 'Ex. TuileLibre42...',
    nameValidationHint: 'Entre 2 et 20 caractères (sans < ni >).',
    existingPlayersTitle: 'Joueurs existants',
    noMatchingPlayers: 'Aucun pseudo existant ne correspond. Vous pouvez le créer ci-dessous.',
    resumeExistingNotice: (name) =>
      `Le pseudo « ${name} » existe déjà. Reprenez ce profil pour conserver votre historique et vos records.`,
    resumeButton: 'Reprendre ce pseudo',
    resumeShort: 'Reprendre',
    closeLabel: 'Fermer',
    createAndStartButton: 'Commencer avec ce pseudo',
    playerStatsLine: (best, games) =>
      `Record : ${best.toLocaleString('fr-FR')} pts · ${games} ${games <= 1 ? 'partie' : 'parties'}`,
    loadingPlayers: 'Recherche des joueurs...',
    leaderboardTitle: 'Classement',
    leaderboardTopPlayers: 'Meilleurs joueurs',
    leaderboardRecentRuns: 'Parties enregistrées',
    leaderboardEmpty: 'Aucun score enregistré pour cette grille.',
    rankHeader: '#',
    playerHeader: 'Pseudo',
    scoreHeader: 'Score',
    detailsHeader: 'Détails',
    gamesCount: (count) => `${count} ${count <= 1 ? 'partie' : 'parties'}`,
    youIndicator: 'vous',
    offlineOrError: 'Impossible de joindre le classement pour le moment.',
  },
  en: {
    appSubtitle: 'Merge tiles until you reach 2048.',
    soundMute: 'Mute sound effects',
    soundUnmute: 'Enable sound effects',
    themeLight: 'Switch to light theme',
    themeDark: 'Switch to dark theme',
    score: 'Score',
    best: 'Best',
    moveSingular: 'move',
    movePlural: 'moves',
    maxTile: 'Max tile',
    gridLabel: 'Grid',
    formatLabel: 'Grid',
    newGame: 'New game',
    undo: 'Undo',
    undoHint: 'Undo last move (Ctrl+Z or U)',
    saveScore: 'Save high score',
    scoreSaved: 'Score saved',
    savingScore: 'Saving...',
    desktopInstructions:
      'Move tiles using arrow keys, WASD/ZQSD, or by swiping on the board. Press U or Ctrl+Z to undo.',
    mobileInstructions:
      'Swipe on the board or use arrow keys to merge matching tiles.',
    victoryTitle: '2048 reached',
    victorySummary: (score, moves) =>
      `Score of ${score.toLocaleString('en-US')} points in ${moves} moves.`,
    continuePlaying: 'Continue',
    gameOverTitle: 'Game over',
    pts: 'pts',
    playAgain: 'Play again',
    currentPlayerLabel: 'Active player',
    switchPlayer: 'Switch player',
    playerSetupTitle: 'Choose your nickname',
    playerSetupSubtitle:
      'Search for your existing player name or pick a new one before starting.',
    privacyBadge: 'Privacy · Datenschutz (Germany)',
    privacyNotice:
      'Do not use your real name or any personal data (in accordance with GDPR / German Datenschutz). Please choose an anonymous nickname.',
    searchOrCreateLabel: 'Search or create a nickname',
    searchPlaceholder: 'e.g. PixelFox42...',
    nameValidationHint: '2 to 20 characters (no < or >).',
    existingPlayersTitle: 'Existing players',
    noMatchingPlayers: 'No matching nickname found. You can create it below.',
    resumeExistingNotice: (name) =>
      `Nickname "${name}" already exists. Resume this profile to keep your previous records.`,
    resumeButton: 'Resume this nickname',
    resumeShort: 'Resume',
    closeLabel: 'Close',
    createAndStartButton: 'Start with this nickname',
    playerStatsLine: (best, games) =>
      `Best: ${best.toLocaleString('en-US')} pts · ${games} ${games === 1 ? 'game' : 'games'}`,
    loadingPlayers: 'Searching players...',
    leaderboardTitle: 'Leaderboard',
    leaderboardTopPlayers: 'Top players',
    leaderboardRecentRuns: 'Recorded runs',
    leaderboardEmpty: 'No high scores recorded for this grid yet.',
    rankHeader: '#',
    playerHeader: 'Nickname',
    scoreHeader: 'Score',
    detailsHeader: 'Details',
    gamesCount: (count) => `${count} ${count === 1 ? 'game' : 'games'}`,
    youIndicator: 'you',
    offlineOrError: 'Unable to reach the leaderboard right now.',
  },
  de: {
    appSubtitle: 'Kombiniere Kacheln bis zur 2048.',
    soundMute: 'Ton ausschalten',
    soundUnmute: 'Ton einschalten',
    themeLight: 'Zum hellen Design wechseln',
    themeDark: 'Zum dunklen Design wechseln',
    score: 'Punkte',
    best: 'Rekord',
    moveSingular: 'Zug',
    movePlural: 'Züge',
    maxTile: 'Höchste Kachel',
    gridLabel: 'Feld',
    formatLabel: 'Format',
    newGame: 'Neues Spiel',
    undo: 'Rückgängig',
    undoHint: 'Letzten Zug rückgängig machen (Strg+Z oder U)',
    saveScore: 'Highscore speichern',
    scoreSaved: 'Gespeichert',
    savingScore: 'Speichern...',
    desktopInstructions:
      'Bewege Kacheln mit den Pfeiltasten, WASD/ZQSD oder per Wischen auf dem Spielfeld. Drücke U oder Strg+Z für Rückgängig.',
    mobileInstructions:
      'Wische auf dem Feld oder nutze die Pfeiltasten zum Kombinieren.',
    victoryTitle: '2048 erreicht',
    victorySummary: (score, moves) =>
      `${score.toLocaleString('de-DE')} Punkte in ${moves} Zügen erreicht.`,
    continuePlaying: 'Weiterspielen',
    gameOverTitle: 'Spiel beendet',
    pts: 'Pkt',
    playAgain: 'Nochmal spielen',
    currentPlayerLabel: 'Aktiver Spieler',
    switchPlayer: 'Spieler wechseln',
    playerSetupTitle: 'Spielernamen wählen',
    playerSetupSubtitle:
      'Suche deinen bisherigen Namen oder wähle ein neues Pseudonym vor Spielbeginn.',
    privacyBadge: 'Datenschutz (Deutschland)',
    privacyNotice:
      'Bitte verwende niemals deinen echten Namen oder personenbezogene Daten (Datenschutz / DSGVO). Wähle ausschließlich ein Pseudonym.',
    searchOrCreateLabel: 'Spielernamen suchen oder erstellen',
    searchPlaceholder: 'z. B. KachelFuchs42...',
    nameValidationHint: '2 bis 20 Zeichen (ohne < oder >).',
    existingPlayersTitle: 'Bekannte Spieler',
    noMatchingPlayers: 'Kein passender Name gefunden. Du kannst ihn unten neu anlegen.',
    resumeExistingNotice: (name) =>
      `Der Name „${name}“ existiert bereits. Nutze dein bestehendes Profil weiter.`,
    resumeButton: 'Mit diesem Namen fortfahren',
    resumeShort: 'Auswählen',
    closeLabel: 'Schließen',
    createAndStartButton: 'Mit diesem Namen starten',
    playerStatsLine: (best, games) =>
      `Rekord: ${best.toLocaleString('de-DE')} Pkt · ${games} ${games === 1 ? 'Spiel' : 'Spiele'}`,
    loadingPlayers: 'Spieler werden gesucht...',
    leaderboardTitle: 'Bestenliste',
    leaderboardTopPlayers: 'Top-Spieler',
    leaderboardRecentRuns: 'Gespeicherte Runden',
    leaderboardEmpty: 'Für dieses Format gibt es noch keine Highscores.',
    rankHeader: '#',
    playerHeader: 'Pseudonym',
    scoreHeader: 'Punkte',
    detailsHeader: 'Details',
    gamesCount: (count) => `${count} ${count === 1 ? 'Spiel' : 'Spiele'}`,
    youIndicator: 'du',
    offlineOrError: 'Bestenliste konnte derzeit nicht geladen werden.',
  },
};

export function getLocale(lang: Language): string {
  switch (lang) {
    case 'fr':
      return 'fr-FR';
    case 'de':
      return 'de-DE';
    default:
      return 'en-US';
  }
}

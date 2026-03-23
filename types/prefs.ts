export interface KordlePrefs {
  hardMode: boolean;
  highContrast: boolean;
  includeLink: boolean;
  includeStreak: boolean;
  stealthMode: boolean;
  onboardingSeen: boolean;
  reviewAsked: boolean;
  reviewNeverAskAgain: boolean;
  firstSolveNotifPrompted: boolean;
}

export interface KordleStats {
  totalPlayed: number;
  totalSolved: number;
  currentStreak: number;
  maxStreak: number;
  perCategory: Record<string, { played: number; solved: number }>;
}

export interface ImportedStatsPatch {
  totalPlayed?: number;
  totalSolved?: number;
  currentStreak?: number;
  maxStreak?: number;
}

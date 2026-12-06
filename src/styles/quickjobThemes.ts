export type QuickJobHallmarkThemeId =
  | 'ultraviolet-night'
  | 'ultraviolet-lavender'
  | 'rim'
  | 'cobalt';

export interface QuickJobThemeOption {
  id: QuickJobHallmarkThemeId;
  label: string;
  triadLabel: string;
  description: string;
}

export const QUICKJOB_THEME_STORAGE_KEY = 'quickjob_hallmark_theme';

export const QUICKJOB_THEMES: ReadonlyArray<QuickJobThemeOption> = [
  {
    id: 'ultraviolet-night',
    label: 'Night',
    triadLabel: 'Obsidian + Violet + Chartreuse',
    description: 'Obsidian canvas, Royal Violet structure, and Signal Chartreuse action pop',
  },
  {
    id: 'ultraviolet-lavender',
    label: 'Lavender',
    triadLabel: 'Lavender + Violet + Emerald',
    description: 'Light lavender paper, deep violet ink, and Pine Emerald accent',
  },
  {
    id: 'rim',
    label: 'Rim',
    triadLabel: 'Carbon + Amber + Cyan',
    description: 'Sharp 0px carbon grid with Solar Amber and Electric Cyan dual signals',
  },
  {
    id: 'cobalt',
    label: 'Cobalt',
    triadLabel: 'Paper + Cobalt + Vermilion',
    description: 'Editorial paper with Fraunces serif display, Cobalt ink, and Vermilion CTA',
  },
];

export const DEFAULT_QUICKJOB_THEME: QuickJobHallmarkThemeId = 'ultraviolet-night';

export function loadSavedHallmarkTheme(): QuickJobHallmarkThemeId {
  try {
    const raw = window.localStorage.getItem(QUICKJOB_THEME_STORAGE_KEY);
    if (raw && QUICKJOB_THEMES.some((theme) => theme.id === raw)) {
      return raw as QuickJobHallmarkThemeId;
    }
  } catch {
    // Ignore storage read blocks in restricted browsing contexts.
  }
  return DEFAULT_QUICKJOB_THEME;
}

export function saveHallmarkTheme(themeId: QuickJobHallmarkThemeId): void {
  try {
    window.localStorage.setItem(QUICKJOB_THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage write blocks in restricted browsing contexts.
  }
}

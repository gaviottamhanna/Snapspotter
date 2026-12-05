import ar from '../i18n/ar.json';
import en from '../i18n/en.json';

/** Ready-made place warnings (PLAN.md Section 9). Texts: warnings.* in en.json and ar.json. */
export const WARNING_PRESETS = ['army', 'private', 'permit', 'drone'] as const;
export type WarningPreset = (typeof WARNING_PRESETS)[number];

/** Both language versions, so a preset fills the English and the Arabic warning together. */
export const presetText = (key: WarningPreset) => ({ en: en.warnings[key], ar: ar.warnings[key] });

/** Adds a line to a warning unless it is already there; tapping again takes it out. */
export function togglePresetLine(text: string, line: string): string {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const has = lines.includes(line);
  return (has ? lines.filter((l) => l !== line) : [...lines, line]).join('\n');
}

export const hasPresetLine = (text: string, line: string) => text.split('\n').some((l) => l.trim() === line);

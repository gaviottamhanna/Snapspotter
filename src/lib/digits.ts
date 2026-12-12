/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits become 0-9, so numbers typed on an Arabic keyboard work. */
export const latinDigits = (s: string) =>
  s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.');

// Design tokens taken from the website (Tailwind classes → values)

export const C = {
  bg: "#f1f5fb", // from-slate-50 via-blue-50
  card: "#ffffff",
  text: "#1e293b", // slate-800
  textMuted: "#64748b", // slate-500
  textFaint: "#94a3b8", // slate-400
  border: "#e2e8f0", // slate-200
  chip: "#f1f5f9", // slate-100
  cyan: "#06b6d4",
  blue: "#3b82f6",
  blue700: "#1d4ed8",
  amber: "#fbbf24",
  orange: "#f97316",
  emerald: "#10b981",
  indigo: "#6366f1",
};

/** bg-gradient-ocean */
export const OCEAN = ["#06b6d4", "#3b82f6"];
/** summer hero: from-slate-900 via-blue-950 to-cyan-900 */
export const SUMMER_HERO = ["#0f172a", "#172554", "#164e63"];
/** winter hero: from-slate-900 via-indigo-950 to-sky-800 */
export const WINTER_HERO = ["#0f172a", "#1e1b4b", "#075985"];
/** snow section: from-indigo-950 via-blue-900 to-sky-700 */
export const SNOW_BG = ["#1e1b4b", "#1e3a8a", "#0369a1"];

export const shadow = {
  shadowColor: "#1f2687",
  shadowOpacity: 0.12,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
} as const;

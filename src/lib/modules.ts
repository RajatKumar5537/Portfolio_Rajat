export interface ModuleSettings {
  expenses: boolean; // Core & Default: always true
  learning: boolean;
  food: boolean;
  wellness: boolean;
  wealth: boolean; // Wealth, SIP & Provident Fund Hub
}

export const DEFAULT_MODULE_SETTINGS: ModuleSettings = {
  expenses: true,
  learning: false,
  food: false,
  wellness: false,
  wealth: false,
};

export const MODULE_STORAGE_KEY_PREFIX = "feature_modules_";

export function getLocalModuleSettings(userId?: string): ModuleSettings {
  if (typeof window === "undefined") return DEFAULT_MODULE_SETTINGS;
  const key = `${MODULE_STORAGE_KEY_PREFIX}${userId || "guest"}`;
  const stored = localStorage.getItem(key);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      return {
        expenses: true, // Always locked on
        learning: Boolean(parsed.learning),
        food: Boolean(parsed.food),
        wellness: Boolean(parsed.wellness),
        wealth: Boolean(parsed.wealth),
      };
    } catch {
      // ignore
    }
  }
  return DEFAULT_MODULE_SETTINGS;
}

export function saveLocalModuleSettings(userId: string | undefined, settings: ModuleSettings) {
  if (typeof window === "undefined") return;
  const key = `${MODULE_STORAGE_KEY_PREFIX}${userId || "guest"}`;
  const payload: ModuleSettings = {
    expenses: true,
    learning: Boolean(settings.learning),
    food: Boolean(settings.food),
    wellness: Boolean(settings.wellness),
    wealth: Boolean(settings.wealth),
  };
  localStorage.setItem(key, JSON.stringify(payload));
  window.dispatchEvent(new CustomEvent("modules-changed", { detail: payload }));
}

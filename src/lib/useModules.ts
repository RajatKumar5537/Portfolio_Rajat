"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  ModuleSettings,
  DEFAULT_MODULE_SETTINGS,
  getLocalModuleSettings,
  saveLocalModuleSettings,
} from "./modules";

export function useModules() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id || session?.user?.email || "guest";
  const [modules, setModules] = useState<ModuleSettings>(() => getLocalModuleSettings(userId));
  const [loading, setLoading] = useState(true);

  // Sync with localStorage and backend UserSettings
  useEffect(() => {
    const current = getLocalModuleSettings(userId);
    setModules(current);

    if (!session?.user) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    async function syncBackendSettings() {
      try {
        const res = await fetch("/api/tracking/expenses/settings");
        if (res.ok) {
          const data = await res.json();
          if (data?.enabledModules && isMounted) {
            const serverModules: ModuleSettings = {
              expenses: true,
              learning: Boolean(data.enabledModules.learning),
              food: Boolean(data.enabledModules.food),
              wellness: Boolean(data.enabledModules.wellness),
              wealth: Boolean(data.enabledModules.wealth),
            };
            setModules(serverModules);
            saveLocalModuleSettings(userId, serverModules);
          }
        }
      } catch (err) {
        console.error("Failed to sync module settings from backend:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    syncBackendSettings();

    const handleModulesChanged = (e: any) => {
      if (e.detail) {
        setModules(e.detail);
      } else {
        setModules(getLocalModuleSettings(userId));
      }
    };

    window.addEventListener("modules-changed", handleModulesChanged);
    window.addEventListener("storage", handleModulesChanged);

    return () => {
      isMounted = false;
      window.removeEventListener("modules-changed", handleModulesChanged);
      window.removeEventListener("storage", handleModulesChanged);
    };
  }, [userId, session]);

  const updateModule = useCallback(
    async (key: keyof ModuleSettings, enabled: boolean) => {
      if (key === "expenses") return; // Expenses is core and cannot be disabled

      const newSettings: ModuleSettings = {
        ...modules,
        expenses: true,
        [key]: enabled,
      };

      // Optimistic update
      setModules(newSettings);
      saveLocalModuleSettings(userId, newSettings);

      try {
        await fetch("/api/tracking/expenses/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabledModules: newSettings }),
        });
      } catch (err) {
        console.error("Failed to save module settings to backend:", err);
      }
    },
    [modules, userId]
  );

  return { modules, updateModule, loading };
}

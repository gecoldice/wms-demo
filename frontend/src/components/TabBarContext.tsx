import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { collectLeaves, navTree } from "../navRoutes";

export interface AppTab {
  key: string;
  label: string;
  path: string;
}

interface TabBarContextValue {
  tabs: AppTab[];
  activeKey: string;
  openTab: (path: string, label?: string) => void;
  closeTab: (key: string) => void;
  activateTab: (key: string) => void;
}

const TabBarContext = createContext<TabBarContextValue | null>(null);

const DEFAULT_TAB: AppTab = { key: "/master/skus", label: "SKU 管理", path: "/master/skus" };

const pathLabelMap = new Map(
  collectLeaves(navTree).map((leaf) => [leaf.path, leaf.label]),
);

export function resolveNavLabel(pathname: string): string {
  const leaves = collectLeaves(navTree);
  let best: { path: string; label: string } | null = null;
  for (const leaf of leaves) {
    if (pathname === leaf.path || pathname.startsWith(`${leaf.path}/`)) {
      if (!best || leaf.path.length > best.path.length) {
        best = leaf;
      }
    }
  }
  if (best) return best.label;
  if (pathname.includes("/receive")) return "收货";
  if (pathname.includes("/pick")) return "拣货";
  if (pathname.includes("/verify")) return "复核";
  return pathname.split("/").filter(Boolean).pop() ?? "页面";
}

export function TabBarProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [tabs, setTabs] = useState<AppTab[]>([DEFAULT_TAB]);

  const openTab = useCallback(
    (path: string, label?: string) => {
      const pathname = path.split('?')[0];
      const resolvedLabel = label ?? pathLabelMap.get(pathname) ?? resolveNavLabel(pathname);
      setTabs((prev) => {
        const existing = prev.find((t) => t.key === pathname);
        if (existing) {
          return prev.map((t) =>
            t.key === pathname ? { ...t, path, label: resolvedLabel } : t,
          );
        }
        return [...prev, { key: pathname, label: resolvedLabel, path }];
      });
      navigate(path);
    },
    [navigate],
  );

  const closeTab = useCallback(
    (key: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((t) => t.key !== key);
        if (location.pathname === key) {
          const fallback = next[next.length - 1];
          navigate(fallback.path);
        }
        return next;
      });
    },
    [location.pathname, navigate],
  );

  const activateTab = useCallback(
    (key: string) => {
      const tab = tabs.find((t) => t.key === key);
      if (tab) navigate(tab.path);
    },
    [navigate, tabs],
  );

  useEffect(() => {
    const fullPath = `${location.pathname}${location.search}`;
    const label = pathLabelMap.get(location.pathname) ?? resolveNavLabel(location.pathname);
    setTabs((prev) => {
      const existing = prev.find((t) => t.key === location.pathname);
      if (existing) {
        if (existing.path === fullPath && existing.label === label) return prev;
        return prev.map((t) =>
          t.key === location.pathname ? { ...t, path: fullPath, label } : t,
        );
      }
      return [...prev, { key: location.pathname, label, path: fullPath }];
    });
  }, [location.pathname, location.search]);

  const value = useMemo(
    () => ({
      tabs,
      activeKey: location.pathname,
      openTab,
      closeTab,
      activateTab,
    }),
    [tabs, location.pathname, openTab, closeTab, activateTab],
  );

  return <TabBarContext.Provider value={value}>{children}</TabBarContext.Provider>;
}

export function useTabBar() {
  const ctx = useContext(TabBarContext);
  if (!ctx) throw new Error("useTabBar must be used within TabBarProvider");
  return ctx;
}

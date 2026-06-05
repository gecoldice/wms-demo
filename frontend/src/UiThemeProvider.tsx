import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ConfigProvider } from "antd";
import zhCN from "antd/locale/zh_CN";
import {
  applyUiThemeCssVars,
  getUiThemePreset,
  loadUiThemeId,
  saveUiThemeId,
  type UiThemeColors,
  type UiThemePreset,
} from "./theme";

interface UiThemeContextValue {
  themeId: string;
  preset: UiThemePreset;
  colors: UiThemeColors;
  setThemeId: (id: string) => void;
}

const UiThemeContext = createContext<UiThemeContextValue | null>(null);

export function UiThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState(loadUiThemeId);
  const preset = useMemo(() => getUiThemePreset(themeId), [themeId]);

  const setThemeId = useCallback((id: string) => {
    saveUiThemeId(id);
    setThemeIdState(id);
  }, []);

  useEffect(() => {
    applyUiThemeCssVars(preset);
  }, [preset]);

  const value = useMemo(
    () => ({
      themeId,
      preset,
      colors: preset.colors,
      setThemeId,
    }),
    [themeId, preset, setThemeId],
  );

  return (
    <UiThemeContext.Provider value={value}>
      <ConfigProvider locale={zhCN} theme={preset.theme}>
        {children}
      </ConfigProvider>
    </UiThemeContext.Provider>
  );
}

export function useUiTheme() {
  const ctx = useContext(UiThemeContext);
  if (!ctx) {
    const preset = getUiThemePreset(loadUiThemeId());
    return {
      themeId: preset.id,
      preset,
      colors: preset.colors,
      setThemeId: (id: string) => {
        saveUiThemeId(id);
        applyUiThemeCssVars(getUiThemePreset(id));
        window.location.reload();
      },
    };
  }
  return ctx;
}

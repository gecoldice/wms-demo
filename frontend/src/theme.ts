import type { ThemeConfig } from "antd";

export interface UiThemeColors {
  selectedRow: string;
  sidebar: string;
  accent: string;
}

export interface UiThemePreset {
  id: string;
  name: string;
  description: string;
  swatches: string[];
  theme: ThemeConfig;
  colors: UiThemeColors;
  cssVars: Record<string, string>;
}

const STORAGE_KEY = "wms-ui-theme-id";
export const DEFAULT_UI_THEME_ID = "macaron";

function preset(
  id: string,
  name: string,
  description: string,
  swatches: string[],
  primary: string,
  layoutBg: string,
  containerBg: string,
  elevatedBg: string,
  border: string,
  text: string,
  textSecondary: string,
  siderBg: string,
  siderHover: string,
  siderSelected: string,
  headerBg: string,
  tableHeaderBg: string,
  tableHoverBg: string,
  selectedRow: string,
): UiThemePreset {
  return {
    id,
    name,
    description,
    swatches,
    theme: {
      token: {
        colorPrimary: primary,
        colorSuccess: "#6B9E8A",
        colorWarning: "#D4A06A",
        colorError: "#C47B8A",
        colorInfo: "#7BA7C4",
        colorBgLayout: layoutBg,
        colorBgContainer: containerBg,
        colorBgElevated: elevatedBg,
        colorBorder: border,
        colorText: text,
        colorTextSecondary: textSecondary,
        borderRadius: 8,
      },
      components: {
        Layout: {
          siderBg,
          headerBg,
          bodyBg: layoutBg,
          triggerBg: siderHover,
        },
        Menu: {
          darkItemBg: siderBg,
          darkSubMenuItemBg: siderHover,
          darkItemSelectedBg: siderSelected,
          darkItemHoverBg: siderHover,
        },
        Card: { headerBg },
        Table: { headerBg: tableHeaderBg, rowHoverBg: tableHoverBg },
      },
    },
    colors: {
      selectedRow,
      sidebar: siderBg,
      accent: primary,
    },
    cssVars: {
      "--wms-primary": primary,
      "--wms-layout-bg": layoutBg,
      "--wms-container-bg": containerBg,
      "--wms-elevated-bg": elevatedBg,
      "--wms-border": border,
      "--wms-text": text,
      "--wms-text-secondary": textSecondary,
      "--wms-selected-row": selectedRow,
      "--wms-tree-active-bg": selectedRow,
      "--wms-tree-active-color": primary,
      "--wms-tree-text": text,
      "--wms-panel-bg": containerBg,
      "--wms-panel-border": border,
      "--wms-card-header-bg": headerBg,
    },
  };
}

export const UI_THEME_PRESETS: UiThemePreset[] = [
  preset(
    "macaron",
    "马卡龙",
    "柔和粉紫，轻盈治愈，适合日常仓储作业界面",
    ["#8B7EC8", "#E8E2F0", "#F5F0FA", "#EDE6F8"],
    "#8B7EC8",
    "#E8E2F0",
    "#FDFBFF",
    "#FFFCFE",
    "#D8CFE6",
    "#3D3654",
    "#6B6280",
    "#4A4568",
    "#5E5878",
    "#8B7EC8",
    "#F5F0FA",
    "#F0EBF8",
    "#F3EEF9",
    "#EDE6F8",
  ),
  preset(
    "macaron-mint",
    "薄荷马卡龙",
    "清透薄荷绿配奶白底，像高级甜品店般干净克制",
    ["#7BAFA0", "#E5F0EC", "#F4FAF8", "#D8EBE5"],
    "#7BAFA0",
    "#E5F0EC",
    "#FAFDFC",
    "#FFFFFF",
    "#C8DDD6",
    "#2E4039",
    "#5C7268",
    "#3D524C",
    "#4E665E",
    "#8FBFAD",
    "#EDF5F2",
    "#E6F0EC",
    "#ECF4F1",
    "#D8EBE5",
  ),
  preset(
    "macaron-peach",
    "蜜桃奶霜",
    "暖调蜜桃与奶油色，柔和却不甜腻，偏轻奢居家感",
    ["#D4A092", "#F5EBE8", "#FFFAF8", "#F5E0DA"],
    "#D4A092",
    "#F5EBE8",
    "#FFFCFA",
    "#FFFFFF",
    "#E8D4CC",
    "#4A3A36",
    "#7A6560",
    "#4A3D3A",
    "#5E4E48",
    "#E0A898",
    "#FAF2EF",
    "#F5EBE7",
    "#F8EFEB",
    "#F5E0DA",
  ),
  preset(
    "macaron-morandi",
    "莫兰迪粉",
    "低饱和灰粉，莫兰迪经典语感，安静而有质感",
    ["#B8959B", "#F0E8EA", "#FDFAFB", "#EBDDE1"],
    "#B8959B",
    "#F0E8EA",
    "#FEFCFB",
    "#FFFFFF",
    "#DECFD3",
    "#453A3D",
    "#756568",
    "#453A3E",
    "#574A4E",
    "#C4A0A7",
    "#F7F0F2",
    "#F0E6E9",
    "#F4ECED",
    "#EBDDE1",
  ),
  preset(
    "macaron-lavender",
    "薰衣草丝绒",
    "雾面薰衣草紫，比经典马卡龙更轻盈，偏精品沙龙气质",
    ["#A094C8", "#EBE8F4", "#FDFCFF", "#E4DEF2"],
    "#A094C8",
    "#EBE8F4",
    "#FEFDFF",
    "#FFFFFF",
    "#D5CEE6",
    "#3A3548",
    "#6A6478",
    "#3F3A52",
    "#524C66",
    "#B5A8D4",
    "#F3EFF8",
    "#EBE6F4",
    "#F0ECF7",
    "#E4DEF2",
  ),
  preset(
    "macaron-sky",
    "海盐浅蓝",
    "粉蓝与海盐白，清爽通透，适合需要专注的长时间操作",
    ["#8AACC8", "#E8EFF5", "#FAFCFE", "#DCE8F2"],
    "#8AACC8",
    "#E8EFF5",
    "#FCFDFE",
    "#FFFFFF",
    "#CDD8E4",
    "#343D48",
    "#5E6A78",
    "#3A4550",
    "#4A5868",
    "#9ABAD4",
    "#EEF3F7",
    "#E6EEF4",
    "#ECF2F7",
    "#DCE8F2",
  ),
  preset(
    "ocean",
    "深海蓝",
    "冷静蓝绿调，专业稳重，适合数据密集场景",
    ["#2F6F8F", "#E6EEF3", "#F4F9FB", "#D9EAF2"],
    "#2F6F8F",
    "#E6EEF3",
    "#FAFCFD",
    "#FFFFFF",
    "#C5D8E3",
    "#1F3340",
    "#5A7280",
    "#1E3A4A",
    "#2A4F63",
    "#3D86A8",
    "#EEF4F7",
    "#E3EEF4",
    "#EAF2F6",
    "#D9EAF2",
  ),
  preset(
    "sage",
    "森系灰绿",
    "低饱和自然色，安静高级，长时间使用不易疲劳",
    ["#6B8F71", "#E8EDE8", "#F6F8F6", "#DCE8DD"],
    "#6B8F71",
    "#E8EDE8",
    "#FCFDFC",
    "#FFFFFF",
    "#CDD8CE",
    "#2E3D32",
    "#5C6B60",
    "#3A4D3E",
    "#4A6250",
    "#7FA885",
    "#F0F4F0",
    "#E6EEE7",
    "#EDF3ED",
    "#DCE8DD",
  ),
  preset(
    "rose-gold",
    "玫瑰金",
    "暖灰与玫瑰金点缀，精致商务感",
    ["#B07D62", "#F3EBE6", "#FFFBF9", "#EAD9CF"],
    "#B07D62",
    "#F3EBE6",
    "#FFFCFA",
    "#FFFFFF",
    "#E2D0C6",
    "#4A3A34",
    "#7A665C",
    "#4A3A34",
    "#5E4A42",
    "#C4937A",
    "#F7F0EB",
    "#F0E6DF",
    "#F5EBE4",
    "#EAD9CF",
  ),
  preset(
    "graphite",
    "石墨银",
    "中性灰蓝，极简企业风，信息层级清晰",
    ["#5B6770", "#ECEFF2", "#F8F9FA", "#DDE3E8"],
    "#5B6770",
    "#ECEFF2",
    "#FFFFFF",
    "#FFFFFF",
    "#D0D7DE",
    "#2B3035",
    "#6B7280",
    "#343A40",
    "#495057",
    "#6C7A89",
    "#F1F3F5",
    "#E9ECEF",
    "#F1F3F5",
    "#DDE3E8",
  ),
  preset(
    "violet-night",
    "紫夜",
    "深紫侧栏 + 浅雾面内容区，偏高端 SaaS 视觉",
    ["#7C5CBF", "#EEEAF5", "#FBFAFD", "#E4DCF2"],
    "#7C5CBF",
    "#EEEAF5",
    "#FEFDFF",
    "#FFFFFF",
    "#D5CAE8",
    "#342B45",
    "#6A6080",
    "#3D2F55",
    "#4E3D66",
    "#9168C4",
    "#F3EFF8",
    "#EBE4F4",
    "#F0EBF7",
    "#E4DCF2",
  ),
];

export function getUiThemePreset(id?: string | null): UiThemePreset {
  return UI_THEME_PRESETS.find((p) => p.id === id) ?? UI_THEME_PRESETS[0];
}

export function loadUiThemeId(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && UI_THEME_PRESETS.some((p) => p.id === saved)) return saved;
  } catch {
    /* ignore */
  }
  return DEFAULT_UI_THEME_ID;
}

export function saveUiThemeId(id: string) {
  localStorage.setItem(STORAGE_KEY, id);
}

export function applyUiThemeCssVars(preset: UiThemePreset) {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(preset.cssVars)) {
    root.style.setProperty(key, value);
  }
}

/** @deprecated use getUiThemePreset().theme */
export const macaronTheme = UI_THEME_PRESETS[0].theme;

/** @deprecated use useUiTheme().colors */
export const macaronColors = UI_THEME_PRESETS[0].colors;

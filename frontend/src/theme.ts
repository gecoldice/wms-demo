import type { ThemeConfig } from "antd";

export const macaronTheme: ThemeConfig = {
  token: {
    colorPrimary: "#8B7EC8",
    colorSuccess: "#6B9E8A",
    colorWarning: "#D4A06A",
    colorError: "#C47B8A",
    colorInfo: "#7BA7C4",
    colorBgLayout: "#E8E2F0",
    colorBgContainer: "#FDFBFF",
    colorBgElevated: "#FFFCFE",
    colorBorder: "#D8CFE6",
    colorText: "#3D3654",
    colorTextSecondary: "#6B6280",
    borderRadius: 8,
  },
  components: {
    Layout: {
      siderBg: "#4A4568",
      headerBg: "#F5F0FA",
      bodyBg: "#E8E2F0",
      triggerBg: "#5E5878",
    },
    Menu: {
      darkItemBg: "#4A4568",
      darkSubMenuItemBg: "#3F3B58",
      darkItemSelectedBg: "#8B7EC8",
      darkItemHoverBg: "#5E5878",
    },
    Card: { headerBg: "#F5F0FA" },
    Table: { headerBg: "#F0EBF8", rowHoverBg: "#F3EEF9" },
  },
};

export const macaronColors = {
  sidebar: "#4A4568",
  lavender: "#8B7EC8",
  selectedRow: "#EDE6F8",
};
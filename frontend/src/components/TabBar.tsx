import { Tabs } from "antd";
import { useTabBar } from "./TabBarContext";
import "./TabBar.css";

export default function TabBar() {
  const { tabs, activeKey, activateTab, closeTab } = useTabBar();

  return (
    <div className="app-tab-bar">
      <Tabs
        type="editable-card"
        hideAdd
        activeKey={activeKey}
        onChange={activateTab}
        onEdit={(key, action) => {
          if (action === "remove" && typeof key === "string") closeTab(key);
        }}
        items={tabs.map((t) => ({
          key: t.key,
          label: t.label,
          closable: tabs.length > 1,
        }))}
      />
    </div>
  );
}

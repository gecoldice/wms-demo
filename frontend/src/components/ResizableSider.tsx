import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Layout, Menu } from "antd";
import type { MenuProps } from "antd";
import { MenuFoldOutlined, MenuUnfoldOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import {
  findOpenKeys,
  filterNavTree,
  isNavGroup,
  navBrandIcon,
  navTree,
  resolveSelectedKey,
  type NavItem,
} from "../navRoutes";
import { useAuth } from "../auth/AuthContext";

const { Sider } = Layout;

const MIN_WIDTH = 180;
const MAX_WIDTH = 360;
const DEFAULT_WIDTH = 220;

interface ResizableSiderProps {
  selectedKey: string;
}

function toMenuItems(
  items: NavItem[],
  navigate: (path: string) => void,
): MenuProps["items"] {
  return items.map((item) => {
    if (isNavGroup(item)) {
      return {
        key: item.key,
        icon: item.icon,
        label: item.label,
        title: item.label,
        children: toMenuItems(item.children, navigate),
      };
    }
    return {
      key: item.key,
      icon: item.icon,
      label: item.label,
      title: item.label,
      onClick: () => navigate(item.path),
    };
  });
}

export default function ResizableSider({ selectedKey }: ResizableSiderProps) {
  const navigate = useNavigate();
  const { can, user, logout } = useAuth();
  const filteredTree = useMemo(() => filterNavTree(navTree, can), [can]);
  const [collapsed, setCollapsed] = useState(false);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [dragging, setDragging] = useState(false);
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const startX = useRef(0);
  const startW = useRef(DEFAULT_WIDTH);

  const resolvedKey = useMemo(
    () => resolveSelectedKey(selectedKey, filteredTree),
    [selectedKey, filteredTree],
  );

  useEffect(() => {
    if (!collapsed) {
      setOpenKeys(findOpenKeys(resolvedKey, filteredTree));
    }
  }, [resolvedKey, collapsed, filteredTree]);

  const menuItems = useMemo(
    () => toMenuItems(filteredTree, (path) => navigate(path)),
    [navigate, filteredTree],
  );

  const onOpenChange = useCallback((keys: string[]) => {
    setOpenKeys(keys);
  }, []);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (collapsed) return;
    setDragging(true);
    startX.current = e.clientX;
    startW.current = width;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, [collapsed, width]);

  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if (!dragging) return;
      const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startW.current + e.clientX - startX.current));
      setWidth(next);
    }
    function onMouseUp() {
      if (!dragging) return;
      setDragging(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    }
    if (dragging) {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [dragging]);

  return (
    <div className="resizable-sider-wrap" style={{ width: collapsed ? 64 : width }}>
      <Sider
        width={width}
        collapsedWidth={64}
        collapsed={collapsed}
        trigger={null}
        style={{ position: "relative" }}
      >
        <div className={`sider-brand${collapsed ? " sider-brand-collapsed" : ""}`}>
          {collapsed ? (
            navBrandIcon
          ) : (
            <>{navBrandIcon}<span className="sider-brand-text">WMS Demo</span></>
          )}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[resolvedKey]}
          openKeys={collapsed ? undefined : openKeys}
          onOpenChange={onOpenChange}
          inlineCollapsed={collapsed}
          triggerSubMenuAction="click"
          items={menuItems}
        />
        <div className="sider-collapse-trigger" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
        </div>
        {!collapsed && user && (
          <div className="sider-user-bar" style={{ padding: '8px 12px', color: '#aaa', fontSize: 12, borderTop: '1px solid #333' }}>
            <div>{user.displayName}</div>
            <a style={{ color: '#8ab4f8' }} onClick={() => { logout(); navigate('/login'); }}>退出</a>
          </div>
        )}
      </Sider>
      {!collapsed && (
        <div
          className={`sider-resize-handle${dragging ? " dragging" : ""}`}
          onMouseDown={onMouseDown}
        />
      )}
    </div>
  );
}

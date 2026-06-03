import { Outlet } from "react-router-dom";

/** 路由级外壳：保证任意页面根节点占满主内容区 */
export default function PageShell() {
  return (
    <div className="app-page">
      <Outlet />
    </div>
  );
}

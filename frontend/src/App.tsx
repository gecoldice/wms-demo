import { Layout } from "antd";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import PageShell from "./components/PageShell";
import ResizableSider from "./components/ResizableSider";
import { collectLeaves, implementedPaths, navTree } from "./navRoutes";
import LoginPage from "./pages/auth/LoginPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import {
  SkuPage,
  PartnersPage,
  WarehousePage,
  UnitConfigPage,
  ProductCategoryPage,
  BrandCategoryPage,
  StatusCategoryPage,
} from "./pages/master";
import {
  InventoryQueryPage,
  InventoryAdjustPage,
  TransactionsPage,
} from "./pages/inventory";
import { InboundListPage, ReceivePage } from "./pages/inbound";
import {
  OutboundListPage,
  OutboundQueryPage,
  PickPage,
  VerifyPage,
} from "./pages/outbound";
import PutawayPage from "./pages/putaway/PutawayPage";
import AppointmentPage from "./pages/appointment/AppointmentPage";
import PdaReceivePage from "./pages/pda/PdaReceivePage";
import PdaPickPage from "./pages/pda/PdaPickPage";
import StocktakePage from "./pages/stocktake";
import "./global.css";

const { Content } = Layout;

const placeholderRoutes = collectLeaves(navTree).filter((r) => !implementedPaths.has(r.path));

export default function App() {
  const location = useLocation();
  const isLogin = location.pathname === "/login";

  if (isLogin) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <Layout style={{ height: "100vh", overflow: "hidden" }}>
      <ResizableSider selectedKey={location.pathname} />
      <Layout style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <Content className="app-content" style={{ background: "#E8E2F0" }}>
          <Routes>
            <Route element={<PageShell />}>
              <Route path="/" element={<Navigate to="/master/skus" replace />} />
              <Route path="/master/partners" element={<PartnersPage />} />
              <Route path="/master/skus" element={<SkuPage />} />
              <Route path="/master/locations" element={<WarehousePage />} />
              <Route path="/master/config/units" element={<UnitConfigPage />} />
              <Route path="/master/config/categories" element={<ProductCategoryPage />} />
              <Route path="/master/config/brand-categories" element={<BrandCategoryPage />} />
              <Route path="/master/config/status" element={<StatusCategoryPage />} />
              <Route path="/inventory/query" element={<InventoryQueryPage />} />
              <Route path="/inventory/adjust" element={<InventoryAdjustPage />} />
              <Route path="/inventory/transactions" element={<TransactionsPage />} />
              <Route path="/inbound" element={<InboundListPage />} />
              <Route path="/inbound/:id/receive" element={<ReceivePage />} />
              <Route path="/warehouse/ops/appointment" element={<AppointmentPage />} />
              <Route path="/putaway" element={<PutawayPage />} />
              <Route path="/outbound" element={<OutboundListPage />} />
              <Route path="/outbound/query" element={<OutboundQueryPage />} />
              <Route path="/outbound/:id/pick" element={<PickPage />} />
              <Route path="/outbound/:id/verify" element={<VerifyPage />} />
              <Route path="/stocktake" element={<StocktakePage />} />
              <Route path="/pda/receive" element={<PdaReceivePage />} />
              <Route path="/pda/pick" element={<PdaPickPage />} />
              <Route path="/org" element={<Navigate to="/master/skus" replace />} />
              {placeholderRoutes.map((r) => (
                <Route
                  key={r.path}
                  path={r.path}
                  element={<PlaceholderPage title={r.label} path={r.path} />}
                />
              ))}
            </Route>
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

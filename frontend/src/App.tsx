import { Layout, Spin } from "antd";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import PageShell from "./components/PageShell";
import ResizableSider from "./components/ResizableSider";
import TabBar from "./components/TabBar";
import { TabBarProvider } from "./components/TabBarContext";
import { collectLeaves, implementedPaths, navTree } from "./navRoutes";
import LoginPage from "./pages/auth/LoginPage";
import { useAuth } from "./auth/AuthContext";
import PlaceholderPage from "./pages/PlaceholderPage";
import {
  SkuPage,
  PartnersPage,
  WarehousePage,
  UnitConfigPage,
  ProductCategoryPage,
  BrandCategoryPage,
  StatusCategoryPage,
  BarcodeRulePage,
} from "./pages/master";
import {
  InventoryQueryPage,
  InventoryAdjustPage,
  TransactionsPage,
  TitleTransferPage,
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
import { CustomerMaintenancePage } from "./pages/sales";
import { AutoBillingPage, ServiceCostPricePage } from "./pages/billing";
import {
  SupplierMaintenancePage,
  MaterialCategoryPage,
  MaterialLibraryPage,
  MaterialReceiptPage,
  MaterialRequestPage,
  MaterialApprovalPage,
} from "./pages/procurement";
import {
  UserManagementPage,
  RoleManagementPage,
  WorkflowConfigPage,
  WorkflowTasksPage,
  AuditLogPage,
} from "./pages/system";
import "./global.css";

const { Content } = Layout;

const placeholderRoutes = collectLeaves(navTree).filter((r) => !implementedPaths.has(r.path));

export default function App() {
  const location = useLocation();
  const { user, loading } = useAuth();
  const isLogin = location.pathname === "/login";

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
        <Spin size="large" tip="加载中…" />
      </div>
    );
  }

  if (isLogin) {
    if (user) return <Navigate to="/master/skus" replace />;
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <TabBarProvider>
      <Layout style={{ height: "100vh", overflow: "hidden" }}>
        <ResizableSider selectedKey={location.pathname} />
        <Layout style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}>
          <TabBar />
          <Content className="app-content" style={{ background: "#E8E2F0", flex: 1, overflow: "auto" }}>
            <Routes>
            <Route element={<PageShell />}>
              <Route path="/" element={<Navigate to="/master/skus" replace />} />
              <Route path="/sales/customers" element={<CustomerMaintenancePage />} />
              <Route path="/warehouse/procurement/service-quote" element={<ServiceCostPricePage />} />
              <Route path="/warehouse/procurement/suppliers" element={<SupplierMaintenancePage />} />
              <Route path="/warehouse/procurement/material-categories" element={<MaterialCategoryPage />} />
              <Route path="/warehouse/procurement/materials" element={<MaterialLibraryPage />} />
              <Route path="/warehouse/procurement/material-receipts" element={<MaterialReceiptPage />} />
              <Route path="/warehouse/procurement/material-requests" element={<MaterialRequestPage />} />
              <Route path="/warehouse/procurement/material-approvals" element={<MaterialApprovalPage />} />
              <Route path="/warehouse/billing" element={<AutoBillingPage />} />
              <Route path="/system/users" element={<UserManagementPage />} />
              <Route path="/system/roles" element={<RoleManagementPage />} />
              <Route path="/system/workflows" element={<WorkflowConfigPage />} />
              <Route path="/system/tasks" element={<WorkflowTasksPage />} />
              <Route path="/profile/settings/logs" element={<AuditLogPage />} />
              <Route path="/master/partners" element={<PartnersPage />} />
              <Route path="/master/skus" element={<SkuPage />} />
              <Route path="/master/locations" element={<WarehousePage />} />
              <Route path="/master/config/units" element={<UnitConfigPage />} />
              <Route path="/master/config/categories" element={<ProductCategoryPage />} />
              <Route path="/master/config/brand-categories" element={<BrandCategoryPage />} />
              <Route path="/master/config/status" element={<StatusCategoryPage />} />
              <Route path="/master/config/barcode-rules" element={<BarcodeRulePage />} />
              <Route path="/inventory/query" element={<InventoryQueryPage />} />
              <Route path="/inventory/adjust" element={<InventoryAdjustPage />} />
              <Route path="/inventory/title-transfer" element={<TitleTransferPage />} />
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
    </TabBarProvider>
  );
}

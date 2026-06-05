import React, { useEffect, useState } from "react";

import ReactDOM from "react-dom/client";

import { BrowserRouter } from "react-router-dom";

import { ConfigProvider, Spin } from "antd";

import zhCN from "antd/locale/zh_CN";

import App from "./App";

import { AuthProvider } from "./auth/AuthContext";

import { macaronTheme } from "./theme";

import { bootstrapMasterConfig } from "./pages/master/master-config-storage";

import "antd/dist/reset.css";

import "./global.css";



function AppBootstrap() {

  const [ready, setReady] = useState(false);



  useEffect(() => {

    bootstrapMasterConfig().finally(() => setReady(true));

  }, []);



  if (!ready) {

    return (

      <div

        style={{

          display: "flex",

          alignItems: "center",

          justifyContent: "center",

          minHeight: "100vh",

          gap: 12,

        }}

      >

        <Spin size="large" />

        <span>正在加载主数据配置…</span>

      </div>

    );

  }



  return (

    <BrowserRouter>

      <AuthProvider>

        <App />

      </AuthProvider>

    </BrowserRouter>

  );

}



ReactDOM.createRoot(document.getElementById("root")!).render(

  <React.StrictMode>

    <ConfigProvider locale={zhCN} theme={macaronTheme}>

      <AppBootstrap />

    </ConfigProvider>

  </React.StrictMode>,

);


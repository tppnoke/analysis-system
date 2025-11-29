"use client";

import React, { PropsWithChildren } from "react";
import { ConfigProvider } from "@arco-design/web-react";
import { AppLayout } from "./AppLayout";
import WebSocketProvider from "./WebSocketProvider";

export function Providers({ children }: PropsWithChildren) {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorBgLayout: "#0b1220",
          colorBgContainer: "#020617",
        },
      }}
      componentConfig={{
        Layout: {
          style: { background: "transparent" },
        },
      }}
    >
      <WebSocketProvider />
      <AppLayout>{children}</AppLayout>
    </ConfigProvider>
  );
}



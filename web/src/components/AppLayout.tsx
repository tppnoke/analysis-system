"use client";

import React, { PropsWithChildren, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Layout, Menu, Button, Avatar, Dropdown } from "@arco-design/web-react";
import { 
  IconDashboard, 
  IconApps, 
  IconStorage, 
  IconNotification, 
  IconMenuFold,
  IconMenuUnfold,
  IconUser,
  IconSettings,
  IconPoweroff
} from "@arco-design/web-react/icon";

const { Sider, Header, Content } = Layout;

const NAV_ITEMS = [
  // { key: "/", label: "系统概览", path: "/", icon: <IconDashboard /> },
  { key: "/dashboard", label: "实时大屏", path: "/dashboard", icon: <IconDashboard />  },
  { key: "/analysis", label: "智能分析", path: "/analysis", icon: <IconApps /> },
  { key: "/alerts", label: "风险预警", path: "/alerts", icon: <IconNotification /> },
  { key: "/data", label: "数据中心", path: "/data", icon: <IconStorage /> },
];


export function AppLayout({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  
  const selectedKey =
    NAV_ITEMS.find((item) =>
      item.key === "/" ? pathname === "/" : pathname.startsWith(item.key)
    )?.key ?? "/";

  const dropList = (
    <Menu>
      <Menu.Item key="1"><IconSettings className="mr-2"/> 系统设置</Menu.Item>
      <Menu.Item key="2"><IconPoweroff className="mr-2"/> 退出登录</Menu.Item>
    </Menu>
  );

  return (
    <Layout className="min-h-screen bg-transparent">
      {/* Sidebar with Glassmorphism */}
      <Sider
        collapsed={collapsed}
        onCollapse={setCollapsed}
        collapsible
        trigger={null}
        breakpoint="lg"
        width={240}
        className="h-screen fixed left-0 top-0 z-50 glass-panel border-r-0"
        theme="light"
      >
        <div className="h-16 flex items-center justify-center gap-2 px-4 overflow-hidden whitespace-nowrap">
          <div className="w-8 h-8 rounded-lg bg-linear-to-tr from-blue-600 to-purple-600 flex items-center justify-center shrink-0 shadow-lg shadow-blue-500/20">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          {!collapsed && (
            <span className="text-lg font-bold bg-linear-to-r from-slate-800 to-slate-600 bg-clip-text text-transparent animate-fade-in">
              舆情智析
            </span>
          )}
        </div>

        <Menu
          theme="light"
          selectedKeys={[selectedKey]}
          style={{ width: '100%' }}
          onClickMenuItem={(key) => {
            const item = NAV_ITEMS.find((nav) => nav.key === key);
            if (item) {
              router.push(item.path);
            }
          }}
        >
          {NAV_ITEMS.map((item) => (
            <Menu.Item key={item.key}>
              <div className="flex items-center gap-3">
                {item.icon}
                <span>{item.label}</span>
              </div>
            </Menu.Item>
          ))}
        </Menu>
      </Sider>

      <Layout className={`transition-all duration-300 ${collapsed ? 'pl-[48px]' : 'pl-[240px]'}`}>
        <Header className="h-16 px-6 flex items-center justify-between sticky top-0 z-40 glass-panel border-b-0 mb-6"
          style={{ 
            borderBottom: '1px solid rgba(226, 232, 240, 0.8)'
          }}
        >
          <div className="flex items-center gap-4">
            <Button 
              shape="circle" 
              className="bg-slate-100! text-slate-600! hover:bg-slate-200! border-0"
              onClick={() => setCollapsed(!collapsed)}
            >
              {collapsed ? <IconMenuUnfold /> : <IconMenuFold />}
            </Button>
            <h2 className="text-lg font-medium text-slate-800">
              {NAV_ITEMS.find(i => i.key === selectedKey)?.label}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <Button shape="circle" className="bg-slate-100! text-slate-600! hover:bg-slate-200! border-0">
              <IconNotification />
            </Button>
            <Dropdown droplist={dropList} position="br">
              <div className="flex items-center gap-3 cursor-pointer hover:bg-slate-100 p-1.5 rounded-full pr-3 transition-colors">
                <Avatar size={32} className="bg-blue-600">
                  <IconUser />
                </Avatar>
                <span className="text-sm text-slate-600 hidden md:block">Administrator</span>
              </div>
            </Dropdown>
          </div>
        </Header>

        <Content className="p-6 min-h-[calc(100vh-64px)]">
          <div className="animate-slide-in">
            {children}
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}

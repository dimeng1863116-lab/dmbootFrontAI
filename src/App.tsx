import React from 'react';
import { BrowserRouter } from 'react-router';
import { AuthProvider } from './context/AuthContext';
import { MenuProvider } from './context/MenuContext';
import { AppRoutes } from './router';

/**
 * 应用根：路由（react-router）+ 全局上下文（Auth / Menu，Context + useReducer）。
 * 页面上下文（PageContext）在布局路由内挂载，见 router.tsx。
 * 2026-12-08 决策：加 react-router 与动态菜单；状态维持 Context；请求层维持 fetch 封装，不引入 Axios。
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <MenuProvider>
          <AppRoutes />
        </MenuProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

import React from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useAuth } from './context/AuthContext';
import { PageContextProvider } from './context/PageContext';
import { HOME_PATH, ROUTE_META } from './constants/routes';
import { AppLayout } from './components/Layout/AppLayout';
import { LoginPage } from './components/Auth/LoginPage';
import {
  AuditPage,
  ForbiddenPage,
  HomeRoutePage,
  NotFoundPage,
  PermissionsPage,
  RolesPage,
  UsersPage,
} from './pages/SystemPages';
import { addAuditLog } from './utils/audit';
import { UserAccount } from './types';

/**
 * 路由表（react-router 声明式模式）：
 * - /login 登录页（已登录访问自动回首页或来源页）
 * - 布局路由 AppLayout：顶栏/侧边栏/标签页外壳，子路由为各业务页
 * - RequireAuth：未登录跳 /login 并记住来源路径，登录后回跳
 * - RequirePerm：按 ROUTE_META.perm 校验，无权落 /403
 * 新增业务页：此处加 <Route>，constants/routes.ts 登记元数据，
 * 后端 sys_permission 配同 path 菜单即可自动出现在动态菜单里。
 */

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authChecked, isLoggedIn } = useAuth();
  const location = useLocation();
  if (!authChecked) {
    return (
      <div className="min-h-screen w-screen bg-[#edf3f8] flex items-center justify-center text-sm text-slate-500">
        正在恢复登录状态…
      </div>
    );
  }
  if (!isLoggedIn) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
};

const RequirePerm: React.FC<{ path: string; children: React.ReactNode }> = ({ path, children }) => {
  const { hasPerm } = useAuth();
  if (!hasPerm(ROUTE_META[path]?.perm)) {
    return <Navigate to="/403" replace />;
  }
  return <>{children}</>;
};

const LoginRoute: React.FC = () => {
  const { authChecked, isLoggedIn, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!authChecked) {
    return (
      <div className="min-h-screen w-screen bg-[#edf3f8] flex items-center justify-center text-sm text-slate-500">
        正在恢复登录状态…
      </div>
    );
  }
  if (isLoggedIn) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== '/login' ? from : HOME_PATH} replace />;
  }

  const handleLogin = (user: UserAccount, perms: string[]) => {
    login(user, perms);
    addAuditLog('系统登录', user.name, `角色: ${user.role}, 邮箱: ${user.email}`);
    const from = (location.state as { from?: string } | null)?.from;
    navigate(from && from !== '/login' ? from : HOME_PATH, { replace: true });
  };

  return <LoginPage onLogin={handleLogin} />;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/login" element={<LoginRoute />} />
    <Route
      element={
        <RequireAuth>
          <PageContextProvider>
            <AppLayout />
          </PageContextProvider>
        </RequireAuth>
      }
    >
      <Route index element={<Navigate to={HOME_PATH} replace />} />
      <Route path="/home" element={<HomeRoutePage />} />
      <Route
        path="/system/users"
        element={<RequirePerm path="/system/users"><UsersPage /></RequirePerm>}
      />
      <Route
        path="/system/roles"
        element={<RequirePerm path="/system/roles"><RolesPage /></RequirePerm>}
      />
      <Route
        path="/system/permissions"
        element={<RequirePerm path="/system/permissions"><PermissionsPage /></RequirePerm>}
      />
      <Route
        path="/system/audit"
        element={<RequirePerm path="/system/audit"><AuditPage /></RequirePerm>}
      />
      <Route path="/403" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
    <Route path="*" element={<Navigate to={HOME_PATH} replace />} />
  </Routes>
);

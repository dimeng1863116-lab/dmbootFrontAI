import React, { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { usePageContext } from '../../context/PageContext';
import { HOME_PATH, getRouteMeta, isPathPermitted } from '../../constants/routes';
import { useSettingsData } from '../../hooks/useSettingsData';
import { WorkspaceTab, EnterpriseHeader } from '../EnterpriseLayout/EnterpriseHeader';
import { EnterpriseSidebar } from '../EnterpriseLayout/EnterpriseSidebar';
import { ChangePasswordModal } from '../Auth/ChangePasswordModal';
import { addAuditLog } from '../../utils/audit';

/** 路由页面可通过 useOutletContext 拿到的布局级能力 */
export interface LayoutOutletContext {
  settings: ReturnType<typeof useSettingsData>;
  showToast: (msg: string) => void;
}

/**
 * 应用外壳（布局路由）：顶栏 / 侧边栏 / 标签页 / 面包屑 + <Outlet/> 页面区。
 * 标签页以路由为身份：访问某路由即开对应标签，点标签即导航，关标签导航到相邻标签。
 * 系统管理数据（useSettingsData）在此持有，经 Outlet context 下发给系统页。
 */
export const AppLayout: React.FC = () => {
  const { currentUser, permissions, logout } = useAuth();
  const { title, category } = usePageContext();
  const location = useLocation();
  const navigate = useNavigate();

  const [openTabs, setOpenTabs] = useState<WorkspaceTab[]>([
    { id: HOME_PATH, title: '首页', closable: false },
  ]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [showChangePassword, setShowChangePassword] = useState(false);

  const showToast = useCallback((msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  }, []);

  const settings = useSettingsData(true, showToast);

  const activePath = location.pathname;

  // 访问路由即开标签（403/404 这类系统页不开标签）
  useEffect(() => {
    if (activePath === '/403') return;
    setOpenTabs(prev => {
      if (prev.some(t => t.id === activePath)) return prev;
      return [...prev, { id: activePath, title: getRouteMeta(activePath).title, closable: true }];
    });
  }, [activePath]);

  // 权限变化时收敛标签：无权标签关掉；当前页无权则回首页（路由守卫也会拦，这里是标签层收敛）
  useEffect(() => {
    setOpenTabs(prev => prev.filter(t => isPathPermitted(t.id, permissions)));
    if (!isPathPermitted(activePath, permissions)) {
      navigate(HOME_PATH, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissions]);

  const handleCloseTab = (tabId: string) => {
    if (openTabs.length <= 1) return;
    const newTabs = openTabs.filter(t => t.id !== tabId);
    setOpenTabs(newTabs);
    if (activePath === tabId) {
      const closedIndex = openTabs.findIndex(t => t.id === tabId);
      const nextTab = newTabs[Math.max(0, closedIndex - 1)] || newTabs[0];
      if (nextTab) navigate(nextTab.id);
    }
  };

  const handleLogout = () => {
    logout();
    settings.resetSettingsData();
    addAuditLog('用户注销登出', currentUser.name, '主动退出系统');
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#eef3f8] text-slate-800 font-sans">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-[#1b65b9] text-white px-4 py-2 rounded-lg shadow-xl border border-blue-400 text-xs font-semibold backdrop-blur-sm animate-in fade-in slide-in-from-top-2 duration-200">
          {notification}
        </div>
      )}

      {/* Change Password Modal */}
      {showChangePassword && (
        <ChangePasswordModal
          onClose={() => setShowChangePassword(false)}
          showToast={showToast}
        />
      )}

      <EnterpriseHeader
        currentUser={currentUser}
        onChangePassword={() => setShowChangePassword(true)}
        onLogout={handleLogout}
        onRefresh={() => window.location.reload()}
        onNavigateHome={() => navigate(HOME_PATH)}
      />

      {/* Main Container: Sidebar + Solid Grey Transition Rail + Content Workspace */}
      <div className="flex-1 flex overflow-hidden">
        <EnterpriseSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        {/* Solid Grey Transition Divider Rail between Sidebar and Workspace */}
        <div
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? '展开主菜单' : '折叠主菜单'}
          className="w-3.5 bg-[#dbe3eb] hover:bg-[#cbd5e1] border-l border-r border-[#cbd5e1] hover:border-[#94a3b8] transition-colors cursor-col-resize flex flex-col items-center justify-center select-none group shadow-inner z-10"
        >
          <div className="w-1.5 h-10 rounded-full bg-[#94a3b8] group-hover:bg-[#64748b] group-hover:h-14 transition-all" />
        </div>

        {/* Center Workspace with Soft Grey Background Padding for Ergonomics */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#eaf0f6] p-1.5 sm:p-2">
          {/* Top Workspace Bar: Dynamic Page Tabs + Breadcrumbs + Status */}
          <div className="h-9 px-2 bg-white/95 border border-[#d6e0eb] border-b-0 rounded-t-lg flex items-center justify-between text-xs text-slate-600 shadow-2xs backdrop-blur-xs select-none">
            {/* Left: Dynamic Workspace Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {openTabs.map((tab) => {
                const isActive = activePath === tab.id;
                return (
                  <div
                    key={tab.id}
                    onClick={() => navigate(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                      isActive
                        ? 'bg-[#e7f1fb] text-[#1b65b9] border-[#b9d7f6] shadow-2xs font-bold'
                        : 'bg-[#f8fafc] hover:bg-[#f1f5f9] text-slate-600 border-slate-200'
                    }`}
                  >
                    <span>{tab.title}</span>
                    {tab.closable !== false && openTabs.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCloseTab(tab.id);
                        }}
                        className="text-slate-400 hover:text-red-500 hover:bg-slate-200/60 rounded-full w-3.5 h-3.5 flex items-center justify-center ml-1 text-[11px] leading-none transition-colors"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Right: Breadcrumb path & system specs */}
            <div className="flex items-center space-x-2 text-[11px] text-slate-500 shrink-0">
              <span className="font-medium text-slate-400 hidden lg:inline">主菜单 / {category} /</span>
              <span className="font-semibold text-[#1b65b9] hidden sm:inline">{title}</span>
              <span className="text-slate-300 hidden sm:inline">|</span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium text-[10px]">
                {currentUser.name}
              </span>
            </div>
          </div>

          {/* Workbench Inner Card Container */}
          <main className="flex-1 flex flex-col overflow-hidden bg-white rounded-b-lg border border-[#d6e0eb] shadow-xs relative">
            <Outlet context={{ settings, showToast } satisfies LayoutOutletContext} />
          </main>
        </div>
      </div>
    </div>
  );
};

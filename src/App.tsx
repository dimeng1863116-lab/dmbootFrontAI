import React, { useEffect, useState } from 'react';
import { BizApi, clearAuth, getStoredPermissions, mapBackendUserToAccount } from './services/api';
import { UserAccount } from './types';
import { VIEW_METADATA, VIEW_PERMS } from './constants/views';
import { useSettingsData } from './hooks/useSettingsData';
import { Workspace } from './components/Workspace';
import { WorkspaceTab, EnterpriseHeader } from './components/EnterpriseLayout/EnterpriseHeader';
import { EnterpriseSidebar } from './components/EnterpriseLayout/EnterpriseSidebar';
import { LoginPage } from './components/Auth/LoginPage';
import { ChangePasswordModal } from './components/Auth/ChangePasswordModal';
import { addAuditLog } from './utils/audit';

// 侧边栏顺序的全部视图：登录后默认视图兜底时，取用户有权限的第一个。
// 'home' 无权限要求，任何登录用户都可达，保证兜底永远有落点。
const ORDERED_VIEW_IDS = [
  'home',
  'settings-users',
  'settings-roles',
  'settings-permissions',
  'settings-audit',
];

// 视图是否可进：VIEW_PERMS 里没列出的登录后都可见，列出的要有对应权限字符。
const isViewPermitted = (viewId: string, perms: string[]) => {
  const required = VIEW_PERMS[viewId];
  return !required || perms.includes(required);
};

/**
 * 应用外壳：只负责登录门禁、顶栏/侧边栏/标签页布局和视图路由。
 * 系统管理数据在 useSettingsData，各页面渲染在 Workspace。
 * 新增业务页面时同步三处：constants/views.ts 登记视图与权限、
 * EnterpriseSidebar 加菜单项、Workspace 加渲染分支。
 */
export default function App() {
  // Authentication state：默认未登录；挂载时用本地 token 调 /auth/me 恢复登录态
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  // 当前用户的权限字符（登录/恢复登录时写入；下一步做菜单按权限过滤时用）
  const [permissions, setPermissions] = useState<string[]>(() => getStoredPermissions());
  const [currentUser, setCurrentUser] = useState<UserAccount>({
    id: '', name: '', role: 'user', email: '', avatar: '', status: 'active', lastActive: '—',
  });

  // Dynamic Workspace Tabs
  const [openTabs, setOpenTabs] = useState<WorkspaceTab[]>([
    { id: 'home', title: '首页', closable: false },
  ]);
  const [activeViewId, setActiveViewId] = useState<string>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);

  // Toast feedback helper
  const [notification, setNotification] = useState<string | null>(null);
  // 修改密码弹窗（顶栏用户下拉菜单里的“修改密码”打开）
  const [showChangePassword, setShowChangePassword] = useState(false);
  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // 系统管理数据（用户 / 角色 / 审计日志，后端 /api/system/*）
  const settings = useSettingsData(isLoggedIn, showToast);

  useEffect(() => {
    const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
    if (!token) {
      setAuthChecked(true);
      return;
    }
    BizApi.auth.getCurrentUser()
      .then((res) => {
        if (res.code !== 200 || !res.data) {
          throw new Error(res.message || '登录已过期');
        }
        setCurrentUser(mapBackendUserToAccount(res.data));
        setPermissions(res.data.permissions || []);
        setIsLoggedIn(true);
      })
      .catch(() => {
        // token 失效/过期：清掉本地凭证，回到登录页
        clearAuth();
        setPermissions([]);
      })
      .finally(() => setAuthChecked(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 登录后按权限收敛标签页与当前视图：当前视图若无权限，
  // 切到用户有权限的第一个视图（'home' 无权限要求，兜底永远可达）。
  useEffect(() => {
    if (!isLoggedIn) return;
    setOpenTabs(prev => prev.filter(t => isViewPermitted(t.id, permissions)));
    if (!isViewPermitted(activeViewId, permissions)) {
      const fallback = ORDERED_VIEW_IDS.find(id => isViewPermitted(id, permissions));
      if (fallback) setActiveViewId(fallback);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, permissions, activeViewId]);

  // Open view from sidebar or internal link
  const handleSelectView = (viewId: string) => {
    // 权限守门：菜单隐藏是第一层，这里是第二层（直接调 handleSelectView 也进不去）
    const requiredPerm = VIEW_PERMS[viewId];
    if (requiredPerm && !permissions.includes(requiredPerm)) {
      showToast('没有权限访问该页面');
      return;
    }
    setActiveViewId(viewId);
    if (!openTabs.some(t => t.id === viewId)) {
      const meta = VIEW_METADATA[viewId] || { title: viewId };
      setOpenTabs(prev => [...prev, { id: viewId, title: meta.title, closable: true }]);
    }
  };

  // Close workspace tab
  const handleCloseTab = (tabId: string) => {
    if (openTabs.length <= 1) return;
    const newTabs = openTabs.filter(t => t.id !== tabId);
    setOpenTabs(newTabs);
    if (activeViewId === tabId) {
      const closedIndex = openTabs.findIndex(t => t.id === tabId);
      const nextTab = newTabs[Math.max(0, closedIndex - 1)] || newTabs[0];
      if (nextTab) setActiveViewId(nextTab.id);
    }
  };

  // 正在用本地 token 恢复登录态时，先显示加载态，避免登录页一闪而过
  if (!authChecked) {
    return (
      <div className="min-h-screen w-screen bg-[#edf3f8] flex items-center justify-center text-sm text-slate-500">
        正在恢复登录状态…
      </div>
    );
  }

  // If not logged in, render the dedicated login page
  if (!isLoggedIn) {
    return (
      <LoginPage
        onLogin={(user, perms) => {
          setCurrentUser(user);
          setPermissions(perms);
          setIsLoggedIn(true);
          showToast(`登录成功！当前用户: ${user.name} (${user.role === 'admin' ? '系统管理员' : '普通用户'})`);
          addAuditLog('系统登录', user.name, `角色: ${user.role}, 邮箱: ${user.email}`);
        }}
      />
    );
  }

  const currentMeta = VIEW_METADATA[activeViewId] || { category: '主菜单', title: '工作区' };
  // 用户有权限的视图一个都没有时，主区域显示空态提示而不是空白页。
  const hasAnyPermittedView = ORDERED_VIEW_IDS.some(id => isViewPermitted(id, permissions));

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

      {/* Enterprise Top Header (identical to iCIVRO Connect) */}
      <EnterpriseHeader
        currentUser={currentUser}
        onChangePassword={() => setShowChangePassword(true)}
        onLogout={() => {
          clearAuth();
          setPermissions([]);
          settings.resetSettingsData();
          setIsLoggedIn(false);
          showToast('您已安全退出系统');
          addAuditLog('用户注销登出', currentUser.name, '主动退出系统');
        }}
        onRefresh={() => window.location.reload()}
        onNavigateHome={() => handleSelectView('home')}
      />

      {/* Main Container: Sidebar + Solid Grey Transition Rail + Content Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Enterprise Menu with Expandable Submenus (identical to photo) */}
        <EnterpriseSidebar
          activeViewId={activeViewId}
          onSelectView={handleSelectView}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          permissions={permissions}
        />

        {/* Solid Grey Transition Divider Rail between Sidebar and Workspace */}
        <div
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? "展开主菜单" : "折叠主菜单"}
          className="w-3.5 bg-[#dbe3eb] hover:bg-[#cbd5e1] border-l border-r border-[#cbd5e1] hover:border-[#94a3b8] transition-colors cursor-col-resize flex flex-col items-center justify-center select-none group shadow-inner z-10"
        >
          {/* Subtle tactile grip handle */}
          <div className="w-1.5 h-10 rounded-full bg-[#94a3b8] group-hover:bg-[#64748b] group-hover:h-14 transition-all" />
        </div>

        {/* Center Workspace with Soft Grey Background Padding for Ergonomics */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#eaf0f6] p-1.5 sm:p-2">
          {/* Top Workspace Bar: Dynamic Page Tabs + Breadcrumbs + Status */}
          <div className="h-9 px-2 bg-white/95 border border-[#d6e0eb] border-b-0 rounded-t-lg flex items-center justify-between text-xs text-slate-600 shadow-2xs backdrop-blur-xs select-none">
            {/* Left: Dynamic Workspace Tabs (moved from top header into workspace) */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {openTabs.map((tab) => {
                const isActive = activeViewId === tab.id;
                return (
                  <div
                    key={tab.id}
                    onClick={() => handleSelectView(tab.id)}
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
              <span className="font-medium text-slate-400 hidden lg:inline">主菜单 / {currentMeta.category} /</span>
              <span className="font-semibold text-[#1b65b9] hidden sm:inline">{currentMeta.title}</span>
              <span className="text-slate-300 hidden sm:inline">|</span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium text-[10px]">
                {currentUser.name}
              </span>
            </div>
          </div>

          {/* Workbench Inner Card Container */}
          <main className="flex-1 flex flex-col overflow-hidden bg-white rounded-b-lg border border-[#d6e0eb] shadow-xs relative">
            {hasAnyPermittedView ? (
              <Workspace
                activeViewId={activeViewId}
                currentUser={currentUser}
                permissions={permissions}
                settings={settings}
                showToast={showToast}
                onSelectView={handleSelectView}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
                <span className="font-semibold text-slate-700">暂无可用模块</span>
                <span>当前账号没有任何模块的访问权限，请联系管理员分配权限。</span>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

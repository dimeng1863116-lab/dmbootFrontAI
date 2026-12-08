import React from 'react';
import { UserAccount } from '../types';
import { HomePage } from './Home/HomePage';
import { UserManagement } from './UserManagement/UserManagement';
import { PermissionManagement } from './UserManagement/PermissionManagement';
import { useSettingsData } from '../hooks/useSettingsData';

interface WorkspaceProps {
  activeViewId: string;
  currentUser: UserAccount;
  /** 当前登录用户的权限字符列表（首页快捷入口按此过滤） */
  permissions: string[];
  settings: ReturnType<typeof useSettingsData>;
  showToast: (msg: string) => void;
  onSelectView: (viewId: string) => void;
}

/**
 * 主工作区：按 activeViewId 渲染各页面。
 * App 只留外层布局（顶栏 / 侧边栏 / 标签页），这里只负责页面内容。
 * 新增业务页面时在此加渲染分支，并同步 constants/views.ts 与 EnterpriseSidebar 菜单。
 */
export const Workspace: React.FC<WorkspaceProps> = ({
  activeViewId,
  currentUser,
  permissions,
  settings,
  showToast,
  onSelectView,
}) => {
  const st = settings;

  // 系统管理页共用的 props（用户 / 角色 / 审计三页共用 UserManagement 组件，initialSection 决定初始页签）
  const userManagementProps = {
    currentUser,
    allUsers: st.allUsers,
    userTotal: st.userTotal,
    onLoadUsers: (params: Parameters<typeof st.loadUsersPage>[0]) => { void st.loadUsersPage(params); },
    roleMemberCounts: st.roleMemberCounts,
    auditLogs: st.auditLogs,
    auditTotal: st.auditTotal,
    onLoadAuditLogs: (params: Parameters<typeof st.loadAuditLogsPage>[0]) => { void st.loadAuditLogsPage(params); },
    roles: st.roles,
    rolePageRoles: st.roleTableRoles,
    roleTotal: st.roleTotal,
    onLoadRolesPage: (params: Parameters<typeof st.loadRolesPage>[0]) => { void st.loadRolesPage(params); },
    onAddRole: st.handleAddRole,
    onUpdateRolePermissions: st.handleUpdateRolePermissions,
    onDeleteRole: st.handleDeleteRole,
    onAddUser: st.handleAddUser,
    onUpdateUser: st.handleUpdateUser,
    onUpdateUserRole: st.handleUpdateUserRole,
    onToggleUserStatus: st.handleToggleUserStatus,
  };

  return (
    <>
      {/* 首页（默认落地页，无权限要求） */}
      {activeViewId === 'home' && (
        <HomePage
          currentUser={currentUser}
          permissions={permissions}
          onSelectView={onSelectView}
        />
      )}

      {/* 系统设置 · 用户管理 */}
      {activeViewId === 'settings-users' && (
        <UserManagement initialSection="users" {...userManagementProps} />
      )}

      {/* 系统设置 · 角色管理 */}
      {activeViewId === 'settings-roles' && (
        <UserManagement initialSection="roles" {...userManagementProps} />
      )}

      {/* 系统设置 · 用户使用日志与操作审计 */}
      {activeViewId === 'settings-audit' && (
        <UserManagement initialSection="audit" {...userManagementProps} />
      )}

      {/* 系统设置 · 权限管理 */}
      {activeViewId === 'settings-permissions' && (
        <PermissionManagement onToast={showToast} />
      )}
    </>
  );
};

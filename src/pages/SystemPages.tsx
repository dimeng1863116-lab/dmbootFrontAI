import React from 'react';
import { Link, useOutletContext } from 'react-router';
import { LayoutOutletContext } from '../components/Layout/AppLayout';
import { useAuth } from '../context/AuthContext';
import { HomePage } from '../components/Home/HomePage';
import { UserManagement } from '../components/UserManagement/UserManagement';
import { PermissionManagement } from '../components/UserManagement/PermissionManagement';
import { HOME_PATH } from '../constants/routes';

/**
 * 路由页面组件：把布局经 Outlet context 下发的 settings/showToast 与 AuthContext
 * 组装成各页面组件的 props。页面本体（UserManagement 等）不感知路由。
 */

export const HomeRoutePage: React.FC = () => {
  const { currentUser, permissions } = useAuth();
  return <HomePage currentUser={currentUser} permissions={permissions} />;
};

function useUserManagementProps() {
  const { settings: st } = useOutletContext<LayoutOutletContext>();
  const { currentUser } = useAuth();
  return {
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
}

// 用户 / 角色 / 审计三页共用 UserManagement 组件，initialSection 决定初始页签
export const UsersPage: React.FC = () => {
  const props = useUserManagementProps();
  return <UserManagement initialSection="users" {...props} />;
};

export const RolesPage: React.FC = () => {
  const props = useUserManagementProps();
  return <UserManagement initialSection="roles" {...props} />;
};

export const AuditPage: React.FC = () => {
  const props = useUserManagementProps();
  return <UserManagement initialSection="audit" {...props} />;
};

export const PermissionsPage: React.FC = () => {
  const { showToast } = useOutletContext<LayoutOutletContext>();
  return <PermissionManagement onToast={showToast} />;
};

/** 403：已登录但无该路由权限（直接输 URL 或权限被收回时落点） */
export const ForbiddenPage: React.FC = () => (
  <div className="flex-1 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
    <span className="text-2xl font-bold text-slate-700">403</span>
    <span>当前账号没有访问该页面的权限，请联系管理员分配权限。</span>
    <Link to={HOME_PATH} className="text-[#1b65b9] font-semibold hover:underline mt-1">回到首页</Link>
  </div>
);

/** 404：未知路径（含后端配了菜单但前端尚未实现页面的 path） */
export const NotFoundPage: React.FC = () => (
  <div className="flex-1 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
    <span className="text-2xl font-bold text-slate-700">404</span>
    <span>该页面不存在，或尚未在前端实现。</span>
    <Link to={HOME_PATH} className="text-[#1b65b9] font-semibold hover:underline mt-1">回到首页</Link>
  </div>
);

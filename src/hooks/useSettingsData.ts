import { useCallback, useEffect, useRef, useState } from 'react';
import { BizApi, getStoredPermissions, mapSysAuditLogToItem, mapSysRoleToCustomRole, mapSysUserToAccount } from '../services/api';
import { AuditLogItem, CustomRole, UserAccount, UserRole } from '../types';
import { addAuditLog } from '../utils/audit';

/**
 * 系统管理数据（用户 / 角色 / 审计日志）：全部走后端 /api/system/*，服务端分页。
 * 从 App.tsx 抽出，行为与原来完全一致：分页逻辑、角色权限保存时的合并规则、
 * roleKey 映射、错误提示都不变。
 *
 * @param isLoggedIn 登录态变化时触发一次加载；退出后复位，下次登录再加载
 * @param showToast 提示函数（由 App 传入）
 */
export function useSettingsData(isLoggedIn: boolean, showToast: (msg: string) => void) {
  // Users & Role state：改走后端 /api/system/*，登录/恢复登录后加载（见下面的 loadSettingsData）
  const [allUsers, setAllUsers] = useState<UserAccount[]>([]); // 当前页用户（服务端分页）
  const [userTotal, setUserTotal] = useState<number>(0); // 服务端用户总数
  const [userPageNum, setUserPageNum] = useState<number>(1);
  const [userPageSize, setUserPageSize] = useState<number>(10);
  const [userKeyword, setUserKeyword] = useState<string>('');
  const [roleMemberCounts, setRoleMemberCounts] = useState<Record<string, number>>({});
  // 每个用户的后端 roleIds（更新用户时必须原样带回，否则后端会清空该用户角色）
  const [userRoleIds, setUserRoleIds] = useState<Record<string, number[]>>({});
  const [roles, setRoles] = useState<CustomRole[]>([]);
  // 角色表服务端分页（与下拉框用的 roles 分开：下拉框要全量角色，表只要当前页）
  const [roleTableRoles, setRoleTableRoles] = useState<CustomRole[]>([]);
  const [roleTotal, setRoleTotal] = useState<number>(0);
  const [rolePageNum, setRolePageNum] = useState<number>(1);
  const [rolePageSize, setRolePageSize] = useState<number>(10);
  const [roleKeyword, setRoleKeyword] = useState<string>('');
  const rolesRef = useRef<CustomRole[]>([]);
  useEffect(() => { rolesRef.current = roles; }, [roles]);
  const settingsLoadedRef = useRef(false);

  // System Audit Logs：服务端分页（后端 /api/system/audit-logs，登录与用户/角色/权限 CRUD 由服务端写日志）
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]); // 当前页日志
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [auditPageNum, setAuditPageNum] = useState<number>(1);
  const [auditPageSize, setAuditPageSize] = useState<number>(10);
  const [auditUsername, setAuditUsername] = useState<string>('');
  const [auditAction, setAuditAction] = useState<string>('');

  // ---- 用户 / 角色服务端数据（后端 /api/system/*）----
  const roleKeyById = (): Map<number, string> => {
    const m = new Map<number, string>();
    rolesRef.current.forEach(r => m.set(Number(r.id), r.code));
    return m;
  };

  // 分页查用户（keyword 匹配用户名或昵称，后端按 id 倒序）
  const loadUsersPage = useCallback(async (params: { pageNum: number; pageSize: number; keyword: string }) => {
    try {
      const res = await BizApi.system.getUsers(params);
      const page = res.data;
      if (!page) throw new Error(res.message || '用户列表为空');
      const keyById = roleKeyById();
      setAllUsers((page.records || []).map(u => mapSysUserToAccount(u, keyById)));
      setUserTotal(page.total || 0);
      setUserPageNum(page.pageNum || params.pageNum);
      setUserPageSize(page.pageSize || params.pageSize);
      setUserKeyword(params.keyword);
      setUserRoleIds(prev => {
        const next = { ...prev };
        (page.records || []).forEach(u => { next[String(u.id)] = u.roleIds || []; });
        return next;
      });
    } catch (e: any) {
      showToast(`加载用户列表失败: ${e?.message || '网络异常'}`);
    }
  }, []);

  // 查角色 + 每个角色的完整权限 id（存 CustomRole.permissionIds，供角色表计数与预览用）
  // 后端角色列表已改为分页：下拉框/人员统计要全量角色，这里拉第 1 页 100 条
  const loadRoles = useCallback(async (): Promise<CustomRole[]> => {
    try {
      const res = await BizApi.system.getRoles({ pageNum: 1, pageSize: 100, keyword: '' });
      const list = res.data?.records || [];
      const mapped = await Promise.all(list.map(async (r) => {
        let permIds: number[] = [];
        try {
          const p = await BizApi.system.getRolePermissions(r.id);
          permIds = p.data || [];
        } catch {
          permIds = []; // 单个角色权限取失败时只给业务菜单，不阻塞整个列表
        }
        return mapSysRoleToCustomRole(r, permIds);
      }));
      setRoles(mapped);
      rolesRef.current = mapped; // 立即同步 ref，后续 loadUsersPage 的角色映射直接用
      return mapped;
    } catch (e: any) {
      showToast(`加载角色列表失败: ${e?.message || '网络异常'}`);
      return [];
    }
  }, []);

  // 角色表当前页（服务端分页，keyword 匹配角色名或 roleKey）
  const loadRolesPage = useCallback(async (params: { pageNum: number; pageSize: number; keyword: string }) => {
    try {
      const res = await BizApi.system.getRoles(params);
      const page = res.data;
      if (!page) throw new Error(res.message || '角色列表为空');
      const mapped = await Promise.all((page.records || []).map(async (r) => {
        let permIds: number[] = [];
        try {
          const p = await BizApi.system.getRolePermissions(r.id);
          permIds = p.data || [];
        } catch {
          permIds = [];
        }
        return mapSysRoleToCustomRole(r, permIds);
      }));
      setRoleTableRoles(mapped);
      setRoleTotal(page.total || 0);
      setRolePageNum(page.pageNum || params.pageNum);
      setRolePageSize(page.pageSize || params.pageSize);
      setRoleKeyword(params.keyword);
    } catch (e: any) {
      showToast(`加载角色列表失败: ${e?.message || '网络异常'}`);
    }
  }, []);

  // 审计日志当前页（服务端分页；username/action 都是后端 LIKE 匹配）
  // 没有 system:audit:view 权限时直接跳过（普通用户登录不应弹错）
  const loadAuditLogsPage = useCallback(async (params: { pageNum: number; pageSize: number; username?: string; action?: string }) => {
    if (!getStoredPermissions().includes('system:audit:view')) return;
    try {
      const res = await BizApi.system.getAuditLogs(params);
      const page = res.data;
      if (!page) throw new Error(res.message || '日志列表为空');
      setAuditLogs((page.records || []).map(mapSysAuditLogToItem));
      setAuditTotal(page.total || 0);
      setAuditPageNum(page.pageNum || params.pageNum);
      setAuditPageSize(page.pageSize || params.pageSize);
      setAuditUsername(params.username || '');
      setAuditAction(params.action || '');
    } catch (e: any) {
      showToast(`加载操作日志失败: ${e?.message || '网络异常'}`);
    }
  }, []);

  // 角色表“关联人员数”：一次性拉全量用户（pageSize=1000）按 roleId 统计；
  // 不能用当前页统计，否则翻页/搜索后数字会变
  const loadRoleMemberCounts = useCallback(async () => {
    try {
      const res = await BizApi.system.getUsers({ pageNum: 1, pageSize: 1000, keyword: '' });
      const keyById = roleKeyById();
      const counts: Record<string, number> = {};
      (res.data?.records || []).forEach(u => {
        (u.roleIds || []).forEach(rid => {
          const code = keyById.get(rid);
          if (code) counts[code] = (counts[code] || 0) + 1;
        });
      });
      setRoleMemberCounts(counts);
    } catch {
      // 计数失败不阻塞主流程，角色表回退到按当前页统计
    }
  }, []);

  // 登录/恢复登录后加载一次设置页数据：先角色（用户映射要用到 id->roleKey），再用户第 1 页，再人员数、角色表第 1 页、日志第 1 页
  const loadSettingsData = useCallback(async () => {
    await loadRoles();
    await loadUsersPage({ pageNum: 1, pageSize: 20, keyword: '' });
    await loadRoleMemberCounts();
    await loadRolesPage({ pageNum: 1, pageSize: 20, keyword: '' });
    await loadAuditLogsPage({ pageNum: 1, pageSize: 20 });
  }, [loadRoles, loadUsersPage, loadRoleMemberCounts, loadRolesPage, loadAuditLogsPage]);

  // 登录成功（登录页回调 / token 恢复都走 isLoggedIn 变化）后加载一次；退出后复位，下次登录再加载
  useEffect(() => {
    if (isLoggedIn && !settingsLoadedRef.current) {
      settingsLoadedRef.current = true;
      void loadSettingsData();
    }
    if (!isLoggedIn) settingsLoadedRef.current = false;
  }, [isLoggedIn, loadSettingsData]);

  // 退出登录时清空已加载的列表（与原来 App 里 onLogout 的行为一致）
  const resetSettingsData = useCallback(() => {
    setAllUsers([]);
    setRoles([]);
    setRoleTableRoles([]);
    setAuditLogs([]);
    setAuditTotal(0);
    setUserTotal(0);
  }, []);

  // ---- 用户操作（调后端，成功后刷新列表；返回 false 表示失败，弹窗不关闭）----
  const handleAddUser = async (payload: { username: string; password: string; nickname: string; email: string | null; roleCode: string }): Promise<boolean> => {
    const role = rolesRef.current.find(r => r.code === payload.roleCode);
    try {
      await BizApi.system.createUser({
        username: payload.username,
        password: payload.password,
        nickname: payload.nickname,
        email: payload.email,
        status: 1,
        roleIds: role ? [Number(role.id)] : [],
      });
      showToast(`新用户账号创建成功: ${payload.nickname} (${payload.roleCode})`);
      addAuditLog('新建用户账号', payload.nickname, `账号: ${payload.username}, 角色: ${payload.roleCode}`);
      await loadUsersPage({ pageNum: 1, pageSize: userPageSize, keyword: userKeyword });
      await loadRoleMemberCounts();
      return true;
    } catch (e: any) {
      showToast(`创建用户失败: ${e?.message || '网络异常'}`);
      return false;
    }
  };

  // 编辑用户：姓名/邮箱/角色/状态/密码（密码留空则不修改，用户名只读不传；邮箱空串表示清空）
  const handleUpdateUser = async (
    userId: string,
    payload: { nickname: string; email: string; password: string; status: number; roleCode: string },
  ): Promise<boolean> => {
    const role = rolesRef.current.find(r => r.code === payload.roleCode);
    if (!role) {
      showToast('未找到对应角色');
      return false;
    }
    try {
      await BizApi.system.updateUser(Number(userId), {
        nickname: payload.nickname,
        email: payload.email,
        status: payload.status,
        roleIds: [Number(role.id)],
        ...(payload.password.trim() ? { password: payload.password } : {}),
      });
      showToast(`用户账号已更新: ${payload.nickname}`);
      addAuditLog('修改用户账号', payload.nickname, `角色: ${payload.roleCode}`);
      await loadUsersPage({ pageNum: userPageNum, pageSize: userPageSize, keyword: userKeyword });
      await loadRoleMemberCounts();
      return true;
    } catch (e: any) {
      showToast(`更新用户失败: ${e?.message || '网络异常'}`);
      return false;
    }
  };

  const handleUpdateUserRole = async (userId: string, newRole: UserRole): Promise<boolean> => {
    const role = rolesRef.current.find(r => r.code === newRole);
    if (!role) {
      showToast('未找到对应角色');
      return false;
    }
    try {
      // 只传 roleIds：后端按非空字段更新，角色关系会整体替换为这一个
      await BizApi.system.updateUser(Number(userId), { roleIds: [Number(role.id)] });
      showToast('用户权限级别已更新');
      addAuditLog('调整用户权限', userId, `新角色: ${newRole}`);
      await loadUsersPage({ pageNum: userPageNum, pageSize: userPageSize, keyword: userKeyword });
      await loadRoleMemberCounts();
      return true;
    } catch (e: any) {
      showToast(`更新用户角色失败: ${e?.message || '网络异常'}`);
      return false;
    }
  };

  const handleToggleUserStatus = async (userId: string): Promise<boolean> => {
    const target = allUsers.find(u => u.id === userId);
    if (!target) return false;
    try {
      // 关键：更新必须带上当前 roleIds，否则后端会清空该用户角色
      let roleIds = userRoleIds[userId];
      if (!roleIds) {
        const res = await BizApi.system.getUser(Number(userId));
        roleIds = res.data?.roleIds || [];
      }
      await BizApi.system.updateUser(Number(userId), {
        status: target.status === 'active' ? 0 : 1,
        roleIds,
      });
      showToast('用户账号状态已变更');
      addAuditLog('变更用户状态', userId, '状态翻转');
      await loadUsersPage({ pageNum: userPageNum, pageSize: userPageSize, keyword: userKeyword });
      return true;
    } catch (e: any) {
      showToast(`变更用户状态失败: ${e?.message || '网络异常'}`);
      return false;
    }
  };

  // ---- 角色操作（调后端，成功后刷新角色列表）----
  const handleAddRole = async (payload: { name: string; code: string; permissionIds: number[] }): Promise<boolean> => {
    try {
      await BizApi.system.createRole({ roleName: payload.name, roleKey: payload.code, permissionIds: payload.permissionIds });
      showToast(`成功新建业务角色: ${payload.name}`);
      addAuditLog('新建系统业务角色', payload.name, `标识: ${payload.code}`);
      await loadRoles();
      await loadRolesPage({ pageNum: rolePageNum, pageSize: rolePageSize, keyword: roleKeyword });
      return true;
    } catch (e: any) {
      showToast(`新建角色失败: ${e?.message || '网络异常'}`);
      return false;
    }
  };

  const handleUpdateRolePermissions = async (
    roleId: string,
    payload: { roleName: string; roleKey: string; permissionIds: number[] },
  ): Promise<boolean> => {
    try {
      // 后端 PUT /roles/{id} 是整体替换：先删光该角色的权限关联，再按传入列表重建。
      // 角色权限弹窗现在展示完整权限树，勾选集就是完整集，直接发，不再合并。
      await BizApi.system.updateRole(Number(roleId), {
        roleName: payload.roleName,
        roleKey: payload.roleKey,
        permissionIds: payload.permissionIds,
      });
      const r = rolesRef.current.find(x => x.id === roleId);
      showToast(`角色 [${r?.name || payload.roleName}] 权限矩阵已更新`);
      addAuditLog('调整角色权限矩阵', r?.name || roleId, `当前授权项: ${payload.permissionIds.length}项`);
      await loadRoles();
      await loadRolesPage({ pageNum: rolePageNum, pageSize: rolePageSize, keyword: roleKeyword });
      return true;
    } catch (e: any) {
      showToast(`更新角色权限失败: ${e?.message || '网络异常'}`);
      return false;
    }
  };

  const handleDeleteRole = async (roleId: string): Promise<boolean> => {
    const r = rolesRef.current.find(x => x.id === roleId);
    try {
      await BizApi.system.deleteRole(Number(roleId));
      showToast(`已删除自定义角色: ${r?.name}`);
      addAuditLog('删除自定义角色', r?.name || roleId, '管理员操作');
      await loadRoles();
      await loadRolesPage({ pageNum: rolePageNum, pageSize: rolePageSize, keyword: roleKeyword });
      await loadRoleMemberCounts();
      return true;
    } catch (e: any) {
      showToast(`删除角色失败: ${e?.message || '网络异常'}`);
      return false;
    }
  };

  return {
    allUsers,
    userTotal,
    userPageNum,
    userPageSize,
    userKeyword,
    roleMemberCounts,
    roles,
    roleTableRoles,
    roleTotal,
    rolePageNum,
    rolePageSize,
    roleKeyword,
    auditLogs,
    auditTotal,
    auditPageNum,
    auditPageSize,
    auditUsername,
    auditAction,
    loadUsersPage,
    loadRoles,
    loadRolesPage,
    loadAuditLogsPage,
    loadRoleMemberCounts,
    loadSettingsData,
    resetSettingsData,
    handleAddUser,
    handleUpdateUser,
    handleUpdateUserRole,
    handleToggleUserStatus,
    handleAddRole,
    handleUpdateRolePermissions,
    handleDeleteRole,
  };
}

/**
 * 后端 API 接口服务层 (API Service Layer)
 *
 * 架构说明:
 * - BizApi: 对接 SpringBoot 后端 dmbootAI (默认代理前缀: /api/v1/biz -> 后端 :8080/api)
 *   基础脚手架仅保留鉴权 (auth) 与系统管理 (system: 用户/角色/权限/审计) 两组接口；
 *   业务接口在新项目中按需新增到 BizApi 下，复用 httpRequest 封装即可。
 * - httpRequest: 基于 fetch 的统一请求封装（自动附带 Bearer token、JSON 解析、
 *   后端 { code, message, data } 业务错误转异常）；fetchAuthedRaw / downloadBlobResponse
 *   供二进制文件下载复用。
 */

import { CustomRole, UserAccount } from '../types';

/**
 * 通用 HTTP 请求响应包装
 */
export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data: T;
  timestamp?: string;
}

/**
 * 后端鉴权返回结构（SpringBoot dmboot，见 /api/auth/*）
 */
export interface BackendUser {
  id: number;
  username: string;
  nickname: string;
  email?: string | null;
  status: number;
  roles: string[];
  roleNames: string[];
  permissions: string[];
}

export interface LoginResult {
  token: string;
  user: BackendUser;
  permissions: string[];
}

export interface MenuNode {
  id: number;
  parentId: number;
  name: string;
  type: number; // 1-目录 2-菜单 3-按钮（菜单树里没有按钮）
  perms: string | null;
  path: string | null;
  component: string | null;
  children: MenuNode[];
}

/** 后端 /api/system/users 分页返回（PageResult VO） */
export interface PageResult<T> {
  records: T[];
  total: number;
  pageNum: number;
  pageSize: number;
  pages: number;
}

/** 后端用户 VO（GET /api/system/users）：注意 roleNames 是角色显示名（如“系统管理员”），不是 roleKey */
export interface SysUserVO {
  id: number;
  username: string;
  nickname: string;
  email: string | null;
  status: number;
  createdAt: string;
  roleIds: number[];
  roleNames: string[];
}

/** 后端角色（GET /api/system/roles 直接返回 SysRole 实体） */
export interface SysRoleVO {
  id: number;
  roleName: string;
  roleKey: string;
}

/** 后端审计日志（GET /api/system/audit-logs）：role 是第一角色显示名（如“系统管理员”，登录失败且用户不存在时为空）；status 为“成功”/“失败” */
export interface SysAuditLogVO {
  id: number;
  username: string;
  role: string;
  action: string;
  target: string;
  details: string;
  status: string;
  createdAt: string;
}

/** 后端权限实体（GET /api/system/permissions 分页） */
export interface SysPermissionVO {
  id: number;
  parentId: number;
  name: string;
  type: number; // 1-目录 2-菜单 3-按钮
  perms: string | null;
  path: string | null;
  component: string | null;
}

/** 后端审计日志 -> 前端 AuditLogItem（时间取 createdAt；状态“成功”-> success，“失败”-> warning） */
export function mapSysAuditLogToItem(l: SysAuditLogVO): import('../types').AuditLogItem {
  return {
    id: String(l.id),
    timestamp: (l.createdAt || '').replace('T', ' ').slice(0, 19),
    username: l.username,
    role: l.role as import('../types').UserRole,
    action: l.action,
    target: l.target,
    details: l.details,
    status: l.status === '失败' ? 'warning' : 'success',
  };
}

/** 后端权限树节点（GET /api/system/permissions/tree） */
export interface PermissionNode {
  id: number;
  parentId: number;
  name: string;
  type: number; // 1-目录 2-菜单 3-按钮
  perms: string | null;
  path: string | null;
  component: string | null;
  children: PermissionNode[];
}

/** 后端 SysUserVO -> 前端 UserAccount。
 * 角色判定不用 roleNames（那是显示名“系统管理员”），而用 roleIds + 角色表的 id->roleKey 映射。 */
export function mapSysUserToAccount(u: SysUserVO, roleKeyById: Map<number, string>): UserAccount {
  const keys = (u.roleIds || [])
    .map(id => roleKeyById.get(id))
    .filter((k): k is string => Boolean(k));
  const role = keys.includes('admin') ? 'admin' : (keys[0] || 'user');
  const name = u.nickname || u.username;
  const created = (u.createdAt || '').replace('T', ' ').slice(0, 16);
  return {
    id: String(u.id),
    name,
    role,
    email: u.email || '',
    username: u.username,
    avatar: (name[0] || '?').toUpperCase(),
    status: u.status === 1 ? 'active' : 'disabled',
    lastActive: created || '—',
    roleIds: u.roleIds || [],
  };
}

/** 后端 SysRoleVO + 该角色的权限 id 列表 -> 前端 CustomRole */
export function mapSysRoleToCustomRole(r: SysRoleVO, permissionIds: number[]): CustomRole {
  return {
    id: String(r.id),
    code: r.roleKey,
    name: r.roleName,
    description: '',
    isSystem: r.roleKey === 'admin' || r.roleKey === 'user',
    permissionIds: [...(permissionIds || [])],
    color: r.roleKey === 'admin' ? '#d97706' : r.roleKey === 'user' ? '#0284c7' : '#64748b',
    createdAt: '—',
  };
}

/** 后端用户 -> 前端 UserAccount（前端各页只认 UserAccount 形状） */
export function mapBackendUserToAccount(u: BackendUser): UserAccount {
  return {
    id: String(u.id),
    name: u.nickname || u.username,
    role: u.roles && u.roles.includes('admin') ? 'admin' : 'user',
    email: u.email || u.username,
    username: u.username,
    avatar: '',
    status: u.status === 1 ? 'active' : 'disabled',
    lastActive: new Date().toISOString(),
  };
}

/** 登录成功后保存 token 与权限字符；remember=false 时放 sessionStorage，关标签页即失效 */
export function saveAuth(token: string, permissions: string[], remember: boolean) {
  const store = remember ? localStorage : sessionStorage;
  const other = remember ? sessionStorage : localStorage;
  other.removeItem('auth_token');
  other.removeItem('auth_permissions');
  store.setItem('auth_token', token);
  store.setItem('auth_permissions', JSON.stringify(permissions || []));
}

export function clearAuth() {
  localStorage.removeItem('auth_token');
  localStorage.removeItem('auth_permissions');
  sessionStorage.removeItem('auth_token');
  sessionStorage.removeItem('auth_permissions');
}

export function getStoredPermissions(): string[] {
  try {
    const raw = localStorage.getItem('auth_permissions') || sessionStorage.getItem('auth_permissions');
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

/** 当前登录 token（localStorage 优先，其次 sessionStorage）；供二进制下载等 httpRequest 覆盖不到的请求复用 */
export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
}

/** 带鉴权的原始 fetch：返回 Response 本体（不解析 JSON），供文件字节 / ZIP 下载使用 */
async function fetchAuthedRaw(endpoint: string, options: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  const headers: Record<string, string> = { ...(options.headers as Record<string, string> || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const response = await fetch(endpoint, { ...options, headers });
  if (!response.ok) {
    let msg = `HTTP 错误: ${response.status} ${response.statusText}`;
    try {
      const j = await response.json();
      if (j.message || j.detail) msg = j.message || j.detail;
    } catch { /* 非 JSON 错误体 */ }
    throw new Error(msg);
  }
  return response;
}

/** 从二进制响应解析文件名（优先 Content-Disposition）并触发浏览器下载，返回实际使用的文件名 */
async function downloadBlobResponse(res: Response, fallbackFilename: string): Promise<string> {
  const blob = await res.blob();
  let filename = fallbackFilename;
  const cd = res.headers.get('Content-Disposition');
  if (cd) {
    const m = /filename\*?=(?:UTF-8''|")?([^";\n]+)/i.exec(cd);
    if (m) {
      try { filename = decodeURIComponent(m[1].replace(/"/g, '')); }
      catch { filename = m[1].replace(/"/g, ''); }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

/**
 * 基础请求封装
 */
async function httpRequest<T>(
  endpoint: string, 
  options: RequestInit = {}
): Promise<T> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token')) : null;

  const defaultHeaders: Record<string, string> = {
    'Accept': 'application/json',
  };

  // 仅在非 FormData 时自动设置 application/json
  if (!(options.body instanceof FormData)) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  const mergedOptions: RequestInit = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...(options.headers as Record<string, string> || {}),
    },
  };

  try {
    const response = await fetch(endpoint, mergedOptions);

    if (!response.ok) {
      let errorMsg = `HTTP 错误: ${response.status} ${response.statusText}`;
      let errorJson: any = null;
      try {
        errorJson = await response.json();
        if (errorJson.message || errorJson.detail) {
          errorMsg = errorJson.message || errorJson.detail;
        }
      } catch {
        // 忽略非 JSON 错误体
      }
      // 把后端返回的 JSON 体挂到 Error 上：登录失败时 data.captchaRequired 告诉前端是否要出验证码
      const err = new Error(errorMsg) as Error & { data?: any };
      if (errorJson) err.data = errorJson.data !== undefined ? errorJson.data : errorJson;
      throw err;
    }

    // 处理 204 No Content
    if (response.status === 204) {
      return {} as T;
    }

    const data = await response.json();
    // 后端统一返回 { code, message, data }：业务失败时 code != 200，要当作异常抛出
    //（登录失败等场景后端也可能直接返回 HTTP 401/403，那时上面 !response.ok 已处理）
    if (data && typeof (data as any).code === 'number' && (data as any).code !== 200) {
      const err = new Error((data as any).message || `业务错误: ${(data as any).code}`) as Error & { data?: any };
      if ((data as any).data !== undefined) err.data = (data as any).data;
      throw err;
    }
    return data as T;
  } catch (error: any) {
    console.error(`[API Request Error] ${endpoint}:`, error);
    throw error;
  }
}

/* =========================================================================
 * SpringBoot 后端 API 模块 (BizApi)
 *    代理路由: /api/v1/biz/... -> 真实服务: http://localhost:8080/api/...
 * ========================================================================= */
export const BizApi = {
  /**
   * 用户与鉴权管理
   */
  auth: {
    // 登录验证：同一用户名连续失败 5 次后，后端要求附带验证码（captchaId + captcha）；
    // 失败响应 HTTP 401，body.data.captchaRequired=true 时登录页展示验证码
    login: (params: { username: string; password: string; captchaId?: string; captcha?: string }) =>
      httpRequest<ApiResponse<LoginResult>>('/api/v1/biz/auth/login', {
        method: 'POST',
        body: JSON.stringify(params),
      }),

    // 取验证码：GET /api/auth/captcha -> { captchaId, image: "data:image/png;base64,..." }，4 字符、5 分钟一次有效
    getCaptcha: () =>
      httpRequest<ApiResponse<{ captchaId: string; image: string }>>('/api/v1/biz/auth/captcha'),

    // 获取当前登录用户画像与权限（后端 /api/auth/me）
    getCurrentUser: () =>
      httpRequest<ApiResponse<BackendUser>>('/api/v1/biz/auth/me'),

    // 获取当前用户的菜单树（后端 /api/auth/menus，按权限过滤后的目录/菜单）
    getMenus: () =>
      httpRequest<ApiResponse<MenuNode[]>>('/api/v1/biz/auth/menus'),

    // 修改密码：凭旧密码改自己的密码（用户名取登录态）。
    // 旧密码错误时后端返回 400，httpRequest 会抛错，调用方 catch 后展示 message
    changePassword: (params: { oldPassword: string; newPassword: string }) =>
      httpRequest<ApiResponse<void>>('/api/v1/biz/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(params),
      }),
  },

  /**
   * 系统管理 (用户 / 角色 / 权限 / 审计日志，后端 /api/system/*)
   */
  system: {
    // 分页查用户：GET /api/system/users?pageNum=&pageSize=&keyword=
    // （keyword 匹配用户名或昵称；后端 PageResult { records, total, pageNum, pageSize, pages }）
    getUsers: (params: { pageNum: number; pageSize: number; keyword?: string }) => {
      const q = new URLSearchParams({
        pageNum: String(params.pageNum),
        pageSize: String(params.pageSize),
      });
      if (params.keyword) q.set('keyword', params.keyword);
      return httpRequest<ApiResponse<PageResult<SysUserVO>>>(
        `/api/v1/biz/system/users?${q.toString()}`
      );
    },

    // 查单个用户（含 roleIds / roleNames）
    getUser: (id: number) =>
      httpRequest<ApiResponse<SysUserVO>>(`/api/v1/biz/system/users/${id}`),

    // 新增用户（password 必填，后端 BCrypt 加密入库；email 可空）
    createUser: (body: { username: string; password: string; nickname: string; email?: string | null; status: number; roleIds: number[] }) =>
      httpRequest<ApiResponse<void>>('/api/v1/biz/system/users', {
        method: 'POST',
        body: JSON.stringify(body),
      }),

    // 更新用户：password 为空/不传则不改密码；email 传空串会清空，传 null 则保持原值；roleIds 为 null/空会清空角色，调用方必须带上当前 roleIds
    updateUser: (id: number, body: Partial<{ username: string; password: string; nickname: string; email: string | null; status: number; roleIds: number[] }>) =>
      httpRequest<ApiResponse<void>>(`/api/v1/biz/system/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),

    // 删除用户
    deleteUser: (id: number) =>
      httpRequest<ApiResponse<void>>(`/api/v1/biz/system/users/${id}`, {
        method: 'DELETE',
      }),

    // 分页查角色：GET /api/system/roles?pageNum=&pageSize=&keyword=
    // （keyword 匹配角色名或 roleKey；注意：后端现在返回 PageResult，不再是裸列表）
    getRoles: (params: { pageNum: number; pageSize: number; keyword?: string }) => {
      const q = new URLSearchParams({
        pageNum: String(params.pageNum),
        pageSize: String(params.pageSize),
      });
      if (params.keyword) q.set('keyword', params.keyword);
      return httpRequest<ApiResponse<PageResult<SysRoleVO>>>(
        `/api/v1/biz/system/roles?${q.toString()}`
      );
    },

    // 取某角色的全部权限 id（含增删改按钮权限）
    getRolePermissions: (id: number) =>
      httpRequest<ApiResponse<number[]>>(`/api/v1/biz/system/roles/${id}/permissions`),

    // 新建角色
    createRole: (body: { roleName: string; roleKey: string; permissionIds: number[] }) =>
      httpRequest<ApiResponse<void>>('/api/v1/biz/system/roles', {
        method: 'POST',
        body: JSON.stringify(body),
      }),

    // 更新角色（后端会整体替换该角色的权限关联，调用方须先合并再传完整 permissionIds）
    updateRole: (id: number, body: { roleName: string; roleKey: string; permissionIds: number[] }) =>
      httpRequest<ApiResponse<void>>(`/api/v1/biz/system/roles/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),

    // 删除角色
    deleteRole: (id: number) =>
      httpRequest<ApiResponse<void>>(`/api/v1/biz/system/roles/${id}`, {
        method: 'DELETE',
      }),

    // 分页查权限：GET /api/system/permissions?pageNum=&pageSize=&keyword=
    // （keyword 匹配权限名或 perms 字符；权限管理页后续用，当前只提供 client 方法）
    getPermissions: (params: { pageNum: number; pageSize: number; keyword?: string }) => {
      const q = new URLSearchParams({
        pageNum: String(params.pageNum),
        pageSize: String(params.pageSize),
      });
      if (params.keyword) q.set('keyword', params.keyword);
      return httpRequest<ApiResponse<PageResult<SysPermissionVO>>>(
        `/api/v1/biz/system/permissions?${q.toString()}`
      );
    },

    // 分页查系统操作日志：GET /api/system/audit-logs?pageNum=&pageSize=&username=&action=
    // （username/action 都是后端 LIKE 匹配；日志由服务端在登录与用户/角色/权限 CRUD 时写入）
    getAuditLogs: (params: { pageNum: number; pageSize: number; username?: string; action?: string }) => {
      const q = new URLSearchParams({
        pageNum: String(params.pageNum),
        pageSize: String(params.pageSize),
      });
      if (params.username) q.set('username', params.username);
      if (params.action) q.set('action', params.action);
      return httpRequest<ApiResponse<PageResult<SysAuditLogVO>>>(
        `/api/v1/biz/system/audit-logs?${q.toString()}`
      );
    },

    // 权限树（权限管理页 + 角色权限弹窗共用，展示后端真实权限树）
    getPermissionTree: () =>
      httpRequest<ApiResponse<PermissionNode[]>>('/api/v1/biz/system/permissions/tree'),

    // 新增权限（POST /api/system/permissions）
    createPermission: (body: { parentId: number; name: string; type: number; perms?: string | null; path?: string | null; component?: string | null }) =>
      httpRequest<ApiResponse<void>>('/api/v1/biz/system/permissions', {
        method: 'POST',
        body: JSON.stringify(body),
      }),

    // 更新权限
    updatePermission: (id: number, body: { parentId: number; name: string; type: number; perms?: string | null; path?: string | null; component?: string | null }) =>
      httpRequest<ApiResponse<void>>(`/api/v1/biz/system/permissions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),

    // 删除权限
    deletePermission: (id: number) =>
      httpRequest<ApiResponse<void>>(`/api/v1/biz/system/permissions/${id}`, {
        method: 'DELETE',
      }),

  },
};

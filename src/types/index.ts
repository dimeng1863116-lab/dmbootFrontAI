/**
 * 基础脚手架类型定义 (Base Scaffold Type Definitions)
 * 仅含鉴权 / RBAC / 系统管理相关的通用类型；业务类型在新项目中按需新增。
 */

export type UserRole = 'admin' | 'user' | string;

export interface CustomRole {
  id: string;
  code: string;
  name: string;
  description: string;
  isSystem: boolean; // true for admin & user
  permissionIds: number[]; // 后端 sys_permission.id 列表（角色的真实权限，来自 GET /roles/{id}/permissions）
  color: string;
  createdAt: string;
}

export interface UserAccount {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  /** 登录账号（用户名，后端 SysUserVO.username）；编辑用户弹窗里只读展示，不可改 */
  username?: string;
  avatar: string;
  status: 'active' | 'disabled';
  lastActive: string;
  /** 后端 sys_user_role 里的角色 id 列表（更新用户时必须原样带回，否则后端会清空角色） */
  roleIds?: number[];
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  username: string;
  role: UserRole;
  action: string;
  target: string;
  details: string;
  status: 'success' | 'warning' | 'info';
}

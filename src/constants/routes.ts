// 路由元数据：path -> 标题 / 分类 / 所需后端权限字符。
// 路径与后端 sys_permission.path 种子保持一致（/system/users 等），
// 动态菜单（/auth/menus）按 path 跳转，路由守卫按 perm 校验。
// 新增业务页面时：在 router.tsx 加路由，在这里登记元数据，
// 后端在 sys_permission 里配目录/菜单（path 与此处一致），菜单会自动出现。
export interface RouteMeta {
  title: string;
  category: string;
  /** 所需权限字符（sys_permission.perms）；不填 = 登录后可见 */
  perm?: string;
}

export const ROUTE_META: Record<string, RouteMeta> = {
  '/home': { category: '工作台', title: '首页' },
  '/system/users': { category: '系统管理', title: '用户管理', perm: 'system:user:view' },
  '/system/roles': { category: '系统管理', title: '角色管理', perm: 'system:role:view' },
  '/system/permissions': { category: '系统管理', title: '权限管理', perm: 'system:permission:view' },
  '/system/audit': { category: '系统管理', title: '用户使用日志', perm: 'system:audit:view' },
  '/403': { category: '系统', title: '无访问权限' },
};

/** 登录后默认落地页（无权限要求，任何登录用户可达） */
export const HOME_PATH = '/home';

/** 按 path 取元数据；未知 path 返回兜底（动态菜单里出现未注册路由时用） */
export function getRouteMeta(path: string): RouteMeta {
  return ROUTE_META[path] ?? { category: '主菜单', title: path };
}

/** 当前用户是否有权进入该 path（无 perm 要求的路由登录后都可进） */
export function isPathPermitted(path: string, permissions: string[]): boolean {
  const required = ROUTE_META[path]?.perm;
  return !required || permissions.includes(required);
}

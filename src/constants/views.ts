// 视图 -> 所需后端权限字符（与 EnterpriseSidebar 里 MenuSubItem.perm 保持一致）。
// 没列出的视图登录后都可见；列出的只有权限列表里有该字符才能进。
// 权限本身在后端数据库配（角色-权限），前端只声明“这个页面要哪个字符”。
// 新增业务页面时：在这里登记视图与权限字符，在 EnterpriseSidebar 加菜单项，
// 在 Workspace 加渲染分支，三处保持一致。
export const VIEW_PERMS: Record<string, string> = {
  'settings-users': 'system:user:view',
  'settings-roles': 'system:role:view',
  'settings-audit': 'system:audit:view',
  'settings-permissions': 'system:permission:view',
};

export const VIEW_METADATA: Record<string, { category: string; title: string }> = {
  'home': { category: '主菜单', title: '首页' },
  'settings-users': { category: '系统设置', title: '用户管理' },
  'settings-roles': { category: '系统设置', title: '角色管理' },
  'settings-audit': { category: '系统设置', title: '用户使用日志' },
  'settings-permissions': { category: '系统设置', title: '权限管理' },
};

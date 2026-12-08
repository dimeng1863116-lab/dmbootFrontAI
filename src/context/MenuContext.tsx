import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { BizApi, MenuNode } from '../services/api';
import { HOME_PATH, ROUTE_META } from '../constants/routes';
import { useAuth } from './AuthContext';

/**
 * 动态菜单上下文：登录后拉 /auth/menus（后端按权限过滤好的目录/菜单树），
 * 映射成侧边栏的分组结构。后端菜单里没有「首页」（sys_permission 种子只有系统管理），
 * 因此前端恒定前置一个静态「工作台 / 首页」分组；接口失败或返回空时整体回退静态菜单，
 * 保证侧边栏永远可用。菜单只负责展示与跳转，真正的权限拦截在路由守卫（RequirePerm）。
 */

export interface SidebarMenuItem {
  path: string;
  label: string;
  perm?: string;
  /** 后端 sys_permission.component，用于选图标；静态项可不填 */
  component?: string;
}

export interface SidebarMenuGroup {
  id: string;
  label: string;
  items: SidebarMenuItem[];
}

interface MenuContextValue {
  groups: SidebarMenuGroup[];
  /** 菜单来源：dynamic = 后端 /auth/menus；fallback = 接口失败/为空时的静态菜单 */
  source: 'dynamic' | 'fallback';
  loading: boolean;
}

const MenuContext = createContext<MenuContextValue | null>(null);

const HOME_GROUP: SidebarMenuGroup = {
  id: 'workbench',
  label: '工作台',
  items: [{ path: HOME_PATH, label: '首页' }],
};

/** 静态回退菜单（与后端种子对齐；接口不可用时用，仍按权限过滤展示） */
function buildFallbackGroups(permissions: string[]): SidebarMenuGroup[] {
  const systemItems: SidebarMenuItem[] = [
    { path: '/system/users', label: '用户管理', perm: 'system:user:view', component: 'UserManagement' },
    { path: '/system/roles', label: '角色管理', perm: 'system:role:view', component: 'RoleManagement' },
    { path: '/system/permissions', label: '权限管理', perm: 'system:permission:view', component: 'PermissionManagement' },
    { path: '/system/audit', label: '用户使用日志', perm: 'system:audit:view', component: 'AuditLog' },
  ].filter(item => !item.perm || permissions.includes(item.perm));
  const groups = [HOME_GROUP];
  if (systemItems.length > 0) {
    groups.push({ id: 'system', label: '系统管理', items: systemItems });
  }
  return groups;
}

/** 后端菜单树 -> 侧边栏分组：type=1 目录成组，type=2 菜单成项；无 path 的菜单跳过 */
function mapMenuTree(nodes: MenuNode[]): SidebarMenuGroup[] {
  const groups: SidebarMenuGroup[] = [];
  for (const node of nodes) {
    if (node.type === 1) {
      const items = (node.children || [])
        .filter(c => c.type === 2 && c.path)
        .map(c => ({
          path: c.path as string,
          label: c.name,
          perm: c.perms || undefined,
          component: c.component || undefined,
        }));
      if (items.length > 0) {
        groups.push({ id: `menu-${node.id}`, label: node.name, items });
      }
    } else if (node.type === 2 && node.path) {
      // 顶层菜单（无目录父级）：归入「主菜单」组
      let main = groups.find(g => g.id === 'menu-main');
      if (!main) {
        main = { id: 'menu-main', label: '主菜单', items: [] };
        groups.push(main);
      }
      main.items.push({
        path: node.path,
        label: node.name,
        perm: node.perms || undefined,
        component: node.component || undefined,
      });
    }
  }
  return groups;
}

export const MenuProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoggedIn, permissions } = useAuth();
  const [dynamicGroups, setDynamicGroups] = useState<SidebarMenuGroup[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) {
      setDynamicGroups(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    BizApi.auth.getMenus()
      .then((res) => {
        if (cancelled) return;
        const groups = res.data ? mapMenuTree(res.data) : [];
        // 后端菜单不含首页：前置静态工作台组；后端若已配 /home 菜单则不重复添加
        const hasHome = groups.some(g => g.items.some(i => i.path === HOME_PATH));
        setDynamicGroups(hasHome ? groups : [HOME_GROUP, ...groups]);
      })
      .catch(() => {
        if (!cancelled) setDynamicGroups(null); // 失败走静态回退
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [isLoggedIn]);

  const value = useMemo<MenuContextValue>(() => {
    if (dynamicGroups && dynamicGroups.length > 0) {
      return { groups: dynamicGroups, source: 'dynamic', loading };
    }
    return { groups: buildFallbackGroups(permissions), source: 'fallback', loading };
  }, [dynamicGroups, permissions, loading]);

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
};

export function useMenu(): MenuContextValue {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error('useMenu 必须在 MenuProvider 内使用');
  return ctx;
}

// ROUTE_META 引用保留：菜单 path 若不在路由表里，侧边栏仍展示，点进去落 404 页，
// 这是后端配了菜单但前端未实现页面时的显式信号（见 router.tsx 的 * 路由）。
export { ROUTE_META };

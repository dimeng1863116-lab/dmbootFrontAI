import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { getRouteMeta } from '../constants/routes';

/**
 * 页面上下文：给未来的 Copilot SDK 注入「用户正在看什么」。
 * 形状与《SSE 流式通信与 Copilot 联动契约》的 pageContext 对齐：
 * route（路由模式，如 /green/buildings/:buildingId）、params（路由参数）、
 * title/category（面包屑元数据）、extras（页面自报的业务上下文，如建筑名称）。
 * 页面组件用 setExtras 上报业务信息；路由切换时 extras 自动清空，避免串页。
 * 本期只做上下文通道，不含任何 Copilot UI。
 */

export interface PageContextValue {
  /** 当前完整路径，如 /green/buildings/45 */
  pathname: string;
  /** 路由模式，如 /green/buildings/:buildingId（未匹配时等于 pathname） */
  routePattern: string;
  /** 路由参数，如 { buildingId: '45' } */
  params: Record<string, string>;
  title: string;
  category: string;
  /** 页面自报的业务上下文（键值对，Copilot 请求时随 pageContext 上送，服务端再净化限额） */
  extras: Record<string, unknown>;
  setExtras: (patch: Record<string, unknown>) => void;
}

const PageContext = createContext<PageContextValue | null>(null);

export const PageContextProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const params = useParams();
  const [extras, setExtrasState] = useState<Record<string, unknown>>({});

  // 路由切换即清空页面自报上下文，防止上一页的建筑信息串到下一页
  useEffect(() => {
    setExtrasState({});
  }, [location.pathname]);

  const setExtras = useCallback((patch: Record<string, unknown>) => {
    setExtrasState(prev => ({ ...prev, ...patch }));
  }, []);

  const value = useMemo<PageContextValue>(() => {
    const meta = getRouteMeta(location.pathname);
    // routePattern：把 params 的值替换回 :key 形式，得到稳定模式串
    let routePattern = location.pathname;
    for (const [key, val] of Object.entries(params)) {
      if (val) routePattern = routePattern.replace(val, `:${key}`);
    }
    return {
      pathname: location.pathname,
      routePattern,
      params: { ...params } as Record<string, string>,
      title: meta.title,
      category: meta.category,
      extras,
      setExtras,
    };
  }, [location.pathname, params, extras, setExtras]);

  return <PageContext.Provider value={value}>{children}</PageContext.Provider>;
};

export function usePageContext(): PageContextValue {
  const ctx = useContext(PageContext);
  if (!ctx) throw new Error('usePageContext 必须在 PageContextProvider 内使用');
  return ctx;
}

import React, { createContext, useCallback, useContext, useEffect, useReducer } from 'react';
import { BizApi, clearAuth, getStoredPermissions, mapBackendUserToAccount } from '../services/api';
import { UserAccount } from '../types';

/**
 * 登录态上下文：token 恢复（/auth/me）、当前用户、权限字符、登录/登出动作。
 * 全局状态按 2026-12-08 决策维持 Context + useReducer，不引入状态库。
 */

interface AuthState {
  /** 是否已完成本地 token 恢复校验（未完成前路由守卫显示加载态，避免登录页闪烁） */
  authChecked: boolean;
  isLoggedIn: boolean;
  currentUser: UserAccount;
  permissions: string[];
}

type AuthAction =
  | { type: 'RESTORE_DONE'; user: UserAccount; permissions: string[] }
  | { type: 'RESTORE_FAIL' }
  | { type: 'LOGIN'; user: UserAccount; permissions: string[] }
  | { type: 'LOGOUT' };

const EMPTY_USER: UserAccount = {
  id: '', name: '', role: 'user', email: '', avatar: '', status: 'active', lastActive: '—',
};

const initialState: AuthState = {
  authChecked: false,
  isLoggedIn: false,
  currentUser: EMPTY_USER,
  permissions: getStoredPermissions(),
};

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'RESTORE_DONE':
      return { authChecked: true, isLoggedIn: true, currentUser: action.user, permissions: action.permissions };
    case 'RESTORE_FAIL':
      return { ...state, authChecked: true, isLoggedIn: false, permissions: [] };
    case 'LOGIN':
      return { authChecked: true, isLoggedIn: true, currentUser: action.user, permissions: action.permissions };
    case 'LOGOUT':
      return { authChecked: true, isLoggedIn: false, currentUser: EMPTY_USER, permissions: [] };
    default:
      return state;
  }
}

interface AuthContextValue extends AuthState {
  /** 登录成功后调用（LoginPage 已 saveAuth，这里只同步内存状态） */
  login: (user: UserAccount, permissions: string[]) => void;
  /** 清本地凭证并回到未登录态；页面跳转由调用方 navigate('/login') 完成 */
  logout: () => void;
  hasPerm: (perm?: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // 挂载时用本地 token 调 /auth/me 恢复登录态；token 失效则清凭证走登录页
  useEffect(() => {
    const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
    if (!token) {
      dispatch({ type: 'RESTORE_FAIL' });
      return;
    }
    BizApi.auth.getCurrentUser()
      .then((res) => {
        if (res.code !== 200 || !res.data) {
          throw new Error(res.message || '登录已过期');
        }
        dispatch({
          type: 'RESTORE_DONE',
          user: mapBackendUserToAccount(res.data),
          permissions: res.data.permissions || [],
        });
      })
      .catch(() => {
        clearAuth();
        dispatch({ type: 'RESTORE_FAIL' });
      });
  }, []);

  const login = useCallback((user: UserAccount, permissions: string[]) => {
    dispatch({ type: 'LOGIN', user, permissions });
  }, []);

  const logout = useCallback(() => {
    clearAuth();
    dispatch({ type: 'LOGOUT' });
  }, []);

  const hasPerm = useCallback(
    (perm?: string) => !perm || state.permissions.includes(perm),
    [state.permissions],
  );

  return (
    <AuthContext.Provider value={{ ...state, login, logout, hasPerm }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用');
  return ctx;
}

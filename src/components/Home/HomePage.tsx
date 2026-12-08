import React from 'react';
import { FileText, Key, ShieldCheck, Users } from 'lucide-react';
import { UserAccount } from '../../types';
import { VIEW_PERMS } from '../../constants/views';

interface HomePageProps {
  currentUser: UserAccount;
  /** 当前登录用户的权限字符列表，快捷入口按此过滤（无权限的不展示） */
  permissions: string[];
  onSelectView: (viewId: string) => void;
}

/**
 * 首页占位页：基础脚手架的默认落地页。
 * 仅展示当前用户信息与系统管理快捷入口；业务首页在新项目中替换本组件即可。
 */
export const HomePage: React.FC<HomePageProps> = ({ currentUser, permissions, onSelectView }) => {
  const shortcuts = [
    { id: 'settings-users', label: '用户管理', desc: '账号创建、启停与角色分配', icon: <Users className="w-5 h-5 text-blue-600" /> },
    { id: 'settings-roles', label: '角色管理', desc: '角色维护与权限授权', icon: <Key className="w-5 h-5 text-amber-600" /> },
    { id: 'settings-permissions', label: '权限管理', desc: '目录 / 菜单 / 按钮权限树维护', icon: <ShieldCheck className="w-5 h-5 text-violet-600" /> },
    { id: 'settings-audit', label: '用户使用日志', desc: '登录与系统管理操作审计', icon: <FileText className="w-5 h-5 text-emerald-600" /> },
  ].filter(s => {
    const required = VIEW_PERMS[s.id];
    return !required || permissions.includes(required);
  });

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-lg font-bold text-[#1e3a5f]">欢迎使用 DM AI Platform</h2>
        <p className="text-sm text-slate-500 mt-1">
          当前用户：{currentUser.name}
          （{currentUser.role === 'admin' ? '系统管理员' : '普通用户'}）
          {currentUser.username ? ` · 账号 ${currentUser.username}` : ''}
        </p>
        <p className="text-sm text-slate-500 mt-3 leading-relaxed">
          这是基础脚手架的首页占位页。登录、RBAC 权限菜单与系统管理（用户 / 角色 / 权限 / 审计）已就绪，
          业务模块将在此基础上逐步接入。
        </p>

        {shortcuts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
            {shortcuts.map(s => (
              <button
                key={s.id}
                onClick={() => onSelectView(s.id)}
                className="flex items-start gap-3 text-left bg-white border border-[#d6e0eb] rounded-lg p-4 hover:border-[#1b65b9] hover:shadow-sm transition-all"
              >
                <span className="shrink-0 mt-0.5">{s.icon}</span>
                <span>
                  <span className="block text-sm font-semibold text-slate-800">{s.label}</span>
                  <span className="block text-xs text-slate-500 mt-0.5">{s.desc}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 mt-6">当前账号暂无系统管理权限，请联系管理员分配权限。</p>
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { 
  Home, 
  RotateCw, 
  Maximize2, 
  ChevronDown,
  Key,
  LogOut 
} from 'lucide-react';
import { UserAccount } from '../../types';

export interface WorkspaceTab {
  id: string;
  title: string;
  icon?: React.ReactNode;
  closable?: boolean;
}

interface EnterpriseHeaderProps {
  currentUser: UserAccount;
  onRefresh: () => void;
  onLogout?: () => void;
  onNavigateHome?: () => void;
  /** 打开修改密码弹窗（顶栏用户下拉菜单里的“修改密码”） */
  onChangePassword?: () => void;
}

export const EnterpriseHeader: React.FC<EnterpriseHeaderProps> = ({
  currentUser,
  onRefresh,
  onLogout,
  onNavigateHome,
  onChangePassword,
}) => {
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  return (
    <header className="h-11 bg-white border-b border-[#dbe3eb] flex items-center justify-between px-3 select-none text-xs text-slate-700 z-30 shrink-0 shadow-xs">
      {/* Brand area identical to iCIVRO Connect in photo */}
      <div className="flex items-center gap-3 overflow-hidden">
        <div 
          onClick={onNavigateHome}
          className="flex items-center gap-2 pr-3 border-r border-[#e2e8f0] shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
        >
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#1b65b9] to-[#0e4484] flex items-center justify-center text-white font-black text-xs shadow-2xs">
            D
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-sm tracking-tight text-[#1e3a5f] whitespace-nowrap leading-tight">
              DM AI <span className="font-normal text-[#1b65b9]">Platform</span>
            </span>
            <span className="text-[9px] text-slate-400 font-mono leading-none tracking-wider">
              AI APPLICATION PLATFORM
            </span>
          </div>
        </div>
      </div>

      {/* Right Utility Icons identical to photo */}
      <div className="flex items-center gap-2 text-slate-500 shrink-0">
        <button
          onClick={onNavigateHome}
          title="返回首页"
          className="p-1 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors"
        >
          <Home className="w-4 h-4" />
        </button>

        <button
          onClick={onRefresh}
          title="刷新页面与数据"
          className="p-1 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors"
        >
          <RotateCw className="w-4 h-4" />
        </button>

        <button
          onClick={() => {
            if (!document.fullscreenElement) {
              document.documentElement.requestFullscreen();
            } else {
              document.exitFullscreen();
            }
          }}
          title="全屏切换"
          className="p-1 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        {/* Role & User Selector */}
        <div className="relative pl-2 border-l border-slate-200">
          <button
            onClick={() => setUserDropdownOpen(!userDropdownOpen)}
            className="flex items-center gap-1.5 px-2 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-xs font-medium text-slate-700"
          >
            <div className="w-5 h-5 rounded-full bg-[#1b65b9] text-white flex items-center justify-center font-bold text-[10px]">
              {currentUser.avatar}
            </div>
            <span className="max-w-[90px] truncate">{currentUser.name}</span>
            <span className={`text-[10px] px-1 py-0.2 rounded font-semibold ${
              currentUser.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
            }`}>
              {currentUser.role === 'admin' ? '管理员' : '普通用户'}
            </span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {userDropdownOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-60 bg-white border border-[#cbd5e1] rounded-lg shadow-xl py-2 z-50 text-xs">
              <div className="px-3 py-1.5 border-b border-slate-100">
                <p className="font-semibold text-slate-800">当前用户</p>
                <p className="text-[11px] text-slate-500">管理员可管理用户、角色与权限</p>
              </div>

              {(onLogout || onChangePassword) && (
                <div className="pt-1 mt-1 border-t border-slate-100">
                  {onChangePassword && (
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onChangePassword();
                      }}
                      className="w-full text-left px-3 py-1.5 flex items-center gap-2 text-slate-700 hover:bg-slate-50 transition-colors font-medium text-xs rounded"
                    >
                      <Key className="w-3.5 h-3.5" />
                      <span>修改密码</span>
                    </button>
                  )}
                  {onLogout && (
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onLogout();
                      }}
                      className="w-full text-left px-3 py-1.5 flex items-center gap-2 text-red-600 hover:bg-red-50 transition-colors font-medium text-xs rounded"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>退出系统登录</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

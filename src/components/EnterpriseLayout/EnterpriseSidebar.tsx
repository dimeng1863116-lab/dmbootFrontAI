import React, { useState } from 'react';
import {
  Home,
  Settings,
  Search,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Users,
  FileText,
  Key,
  ShieldCheck
} from 'lucide-react';

export interface MenuSubItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string;
  /**
   * 后端权限字符（sys_permission.perms），混合菜单方案的约定：
   * - 不填：登录后所有人可见（业务菜单目前都这样，以后要收紧只须填上字符，后端配好即可）
   * - 填了：只有权限列表里有该字符的用户才可见；后端在角色里配（/api/system/roles）
   */
  perm?: string;
}

export interface MenuGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  subItems: MenuSubItem[];
}

interface EnterpriseSidebarProps {
  activeViewId: string;
  onSelectView: (viewId: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  /** 当前登录用户的权限字符列表（登录接口 / /api/auth/me 返回），用于过滤菜单 */
  permissions: string[];
}

export const EnterpriseSidebar: React.FC<EnterpriseSidebarProps> = ({
  activeViewId,
  onSelectView,
  collapsed,
  onToggleCollapse,
  permissions,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  
  // Expanded menu groups state (default all open)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    workbench: true,
    settings: true,
  });

  const toggleGroup = (groupId: string, directViewId?: string) => {
    if (directViewId) {
      onSelectView(directViewId);
    }
    setExpandedGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  // Structured menu tree
  // 新增业务菜单组时在此追加，并同步 constants/views.ts 的 VIEW_PERMS / VIEW_METADATA。
  const menuGroups: MenuGroup[] = [
    {
      id: 'workbench',
      label: '工作台',
      icon: <Home className="w-4 h-4 text-[#1b65b9]" />,
      subItems: [
        { id: 'home', label: '首页', icon: <Home className="w-3.5 h-3.5 text-[#1b65b9]" /> },
      ],
    },
    {
      id: 'settings',
      label: '系统设置',
      icon: <Settings className="w-4 h-4 text-slate-700" />,
      subItems: [
        { id: 'settings-users', label: '用户管理', icon: <Users className="w-3.5 h-3.5 text-blue-600" />, perm: 'system:user:view' },
        { id: 'settings-roles', label: '角色管理', icon: <Key className="w-3.5 h-3.5 text-amber-600" />, perm: 'system:role:view' },
        { id: 'settings-permissions', label: '权限管理', icon: <ShieldCheck className="w-3.5 h-3.5 text-violet-600" />, perm: 'system:permission:view' },
        { id: 'settings-audit', label: '用户使用日志', icon: <FileText className="w-3.5 h-3.5 text-emerald-600" />, perm: 'system:audit:view' },
      ],
    },
  ];

  return (
    <aside 
      className={`bg-[#ebf0f5] border-r border-[#cbd6e2] shadow-[2px_0_8px_-2px_rgba(30,58,95,0.07)] flex flex-col justify-between shrink-0 select-none transition-all duration-200 z-20 relative ${
        collapsed ? 'w-14' : 'w-64'
      }`}
    >
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Sidebar Header identical to photo */}
        <div className="h-9 px-3 border-b border-[#dbe3eb] flex items-center justify-between text-xs font-bold text-[#1e3a5f] bg-[#e4edf5] shrink-0">
          {!collapsed && <span>主菜单</span>}
          <div className="flex items-center text-slate-500">
            {!collapsed && <Search className="w-3.5 h-3.5" />}
          </div>
        </div>

        {/* Search input when expanded */}
        {!collapsed && (
          <div className="p-2 border-b border-[#dbe3eb] bg-[#f2f6fa] shrink-0">
            <div className="relative">
              <input
                type="text"
                placeholder="搜索菜单与功能..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white border border-[#cbd5e1] rounded px-2.5 py-1 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:border-[#1b65b9]"
              />
              <Search className="w-3 h-3 text-slate-400 absolute right-2.5 top-2" />
            </div>
          </div>
        )}

        {/* Tree Menu List with Expandable Submenus */}
        <div className="flex-1 overflow-y-auto py-1.5 space-y-1">
          {menuGroups.map((group) => {
            const isExpanded = expandedGroups[group.id] ?? true;

            // Permission filter (hybrid menu): hide items whose perm the user lacks.
            // A group with no visible items left is hidden entirely.
            const permittedSubItems = group.subItems.filter(item =>
              !item.perm || permissions.includes(item.perm)
            );
            if (permittedSubItems.length === 0) return null;

            const hasActiveChild = permittedSubItems.some(item => item.id === activeViewId);

            // Search filter
            const matchedSubItems = permittedSubItems.filter(item =>
              !searchTerm ||
              item.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
              group.label.toLowerCase().includes(searchTerm.toLowerCase())
            );

            if (searchTerm && matchedSubItems.length === 0) return null;

            return (
              <div key={group.id} className="text-xs">
                {/* Top-Level Group Header */}
                <button
                  onClick={() => {
                    if (permittedSubItems.length === 1) {
                      onSelectView(permittedSubItems[0].id);
                    }
                    toggleGroup(group.id);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left font-bold transition-colors ${
                    hasActiveChild ? 'text-[#1b65b9] bg-[#e0effe]/70' : 'text-[#1e3a5f] hover:bg-[#e2eaf2]'
                  }`}
                  title={group.label}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="shrink-0">{group.icon}</span>
                    {!collapsed && <span className="truncate">{group.label}</span>}
                  </div>
                  {!collapsed && (
                    <span className="text-slate-400">
                      {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    </span>
                  )}
                </button>

                {/* Submenu Items */}
                {(!collapsed && (isExpanded || searchTerm)) && (
                  <div className="pl-4 pr-1 py-0.5 space-y-0.5 border-l-2 border-slate-300 ml-5 my-0.5">
                    {matchedSubItems.map((sub) => {
                      const isSelected = activeViewId === sub.id;
                      return (
                        <button
                          key={sub.id}
                          onClick={() => onSelectView(sub.id)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-sm text-left transition-colors text-xs ${
                            isSelected
                              ? 'bg-[#1b65b9] text-white font-semibold shadow-2xs'
                              : 'text-slate-700 hover:bg-[#dbe7f3] hover:text-slate-900'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            {sub.icon && <span className={isSelected ? 'text-white' : 'text-slate-500'}>{sub.icon}</span>}
                            <span className="truncate">{sub.label}</span>
                          </div>
                          {sub.badge && (
                            <span className={`text-[10px] px-1 py-0.2 rounded font-mono ${
                              isSelected ? 'bg-white/20 text-white font-bold' : 'bg-blue-100 text-[#1b65b9]'
                            }`}>
                              {sub.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Collapse button at bottom identical to photo's `<< 收起主菜单` */}
      <div className="p-2 border-t border-[#d4dde7] bg-[#e4ecf3] shrink-0">
        <button
          onClick={onToggleCollapse}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span className="text-[11px] font-medium">收起主菜单</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};

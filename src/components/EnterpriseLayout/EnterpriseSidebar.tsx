import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router';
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
  ShieldCheck,
  Folder,
  File,
} from 'lucide-react';
import { SidebarMenuItem, useMenu } from '../../context/MenuContext';

interface EnterpriseSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

/** 菜单项图标：优先按后端 component 名映射，其次按 path，最后通用图标 */
function itemIcon(item: SidebarMenuItem, className: string): React.ReactNode {
  switch (item.component) {
    case 'UserManagement': return <Users className={className} />;
    case 'RoleManagement': return <Key className={className} />;
    case 'PermissionManagement': return <ShieldCheck className={className} />;
    case 'AuditLog': return <FileText className={className} />;
    default: break;
  }
  if (item.path === '/home') return <Home className={className} />;
  return <File className={className} />;
}

function groupIcon(groupId: string, className: string): React.ReactNode {
  if (groupId === 'workbench') return <Home className={className} />;
  if (groupId === 'system') return <Settings className={className} />;
  return <Folder className={className} />;
}

/**
 * 侧边栏：渲染 MenuContext 的菜单分组（后端 /auth/menus 动态菜单，失败时静态回退）。
 * 点击菜单项走路由导航（NavLink），激活态按当前 pathname 判定。
 * 权限过滤由后端菜单接口完成；静态回退时 MenuContext 已按权限过滤。
 */
export const EnterpriseSidebar: React.FC<EnterpriseSidebarProps> = ({
  collapsed,
  onToggleCollapse,
}) => {
  const { groups } = useMenu();
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => ({ ...prev, [groupId]: !(prev[groupId] ?? true) }));
  };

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
          {groups.map((group) => {
            const isExpanded = expandedGroups[group.id] ?? true;
            const hasActiveChild = group.items.some(item => item.path === location.pathname);

            const matchedItems = group.items.filter(item =>
              !searchTerm ||
              item.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
              group.label.toLowerCase().includes(searchTerm.toLowerCase())
            );
            if (searchTerm && matchedItems.length === 0) return null;

            return (
              <div key={group.id} className="text-xs">
                {/* Top-Level Group Header */}
                <button
                  onClick={() => toggleGroup(group.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left font-bold transition-colors ${
                    hasActiveChild ? 'text-[#1b65b9] bg-[#e0effe]/70' : 'text-[#1e3a5f] hover:bg-[#e2eaf2]'
                  }`}
                  title={group.label}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="shrink-0">{groupIcon(group.id, 'w-4 h-4 text-[#1b65b9]')}</span>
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
                    {matchedItems.map((item) => (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        className={({ isActive }) =>
                          `w-full flex items-center gap-2 px-2.5 py-1.5 rounded-sm text-left transition-colors text-xs ${
                            isActive
                              ? 'bg-[#1b65b9] text-white font-semibold shadow-2xs'
                              : 'text-slate-700 hover:bg-[#dbe7f3] hover:text-slate-900'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span className={isActive ? 'text-white' : 'text-slate-500'}>
                              {itemIcon(item, 'w-3.5 h-3.5')}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    ))}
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

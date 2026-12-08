import React, { useState, useEffect, useRef } from 'react';
import { 
  AuditLogItem, 
  CustomRole, 
  UserAccount, 
  UserRole 
} from '../../types';
import { 
  Users, 
  FileText, 
  UserPlus, 
  Key, 
  Check, 
  X, 
  Search,
  Filter,
  CheckCircle2,
  Plus,
  Trash2,
  Edit2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Shield
} from 'lucide-react';
import { BizApi, type PermissionNode } from '../../services/api';
import {
  collectPermissionIds,
  togglePermissionIds,
  permissionNodeState,
  permissionNameMap,
  normalizeCheckedIds,
} from '../../utils/permissionTree';

interface UserManagementProps {
  currentUser: UserAccount;
  /** 当前页用户（服务端分页，后端按 keyword 过滤、按 id 倒序） */
  allUsers: UserAccount[];
  /** 服务端用户总数（分页条用这个，不用当前页长度） */
  userTotal?: number;
  /** 翻页 / 改每页条数 / 搜索时调后端重新拉一页 */
  onLoadUsers?: (params: { pageNum: number; pageSize: number; keyword: string }) => void;
  /** 角色 code -> 关联人员数（App 一次性拉全量用户统计；没有时回退到按当前页统计） */
  roleMemberCounts?: Record<string, number>;
  /** 角色表当前页（服务端分页；下拉框用的 roles 是另外一份全量数据） */
  rolePageRoles?: CustomRole[];
  roleTotal?: number;
  onLoadRolesPage?: (params: { pageNum: number; pageSize: number; keyword: string }) => void;
  /** 审计日志当前页（服务端分页） */
  auditLogs: AuditLogItem[];
  auditTotal?: number;
  onLoadAuditLogs?: (params: { pageNum: number; pageSize: number; username?: string; action?: string }) => void;
  /** 新建用户：username=登录账号，password 必填，nickname=姓名，email=企业邮箱（可空），roleCode=角色标识 */
  onAddUser: (payload: { username: string; password: string; nickname: string; email: string | null; roleCode: string }) => Promise<boolean>;
  /** 编辑用户：姓名/邮箱/角色/状态/密码（密码留空则不修改，邮箱空串表示清空），用户名只读 */
  onUpdateUser: (userId: string, payload: { nickname: string; email: string; password: string; status: number; roleCode: string }) => Promise<boolean>;
  onUpdateUserRole: (userId: string, newRole: UserRole) => Promise<boolean>;
  onToggleUserStatus: (userId: string) => Promise<boolean>;
  roles?: CustomRole[];
  /** 新建角色：传对话框里勾选的完整后端权限 id 集（后端整体替换） */
  onAddRole?: (payload: { name: string; code: string; permissionIds: number[] }) => Promise<boolean>;
  /** 改角色权限：传对话框里勾选的完整后端权限 id 集（后端整体替换，不合并） */
  onUpdateRolePermissions?: (roleId: string, payload: { roleName: string; roleKey: string; permissionIds: number[] }) => Promise<boolean>;
  onDeleteRole?: (roleId: string) => Promise<boolean>;
  initialSection?: 'users' | 'roles' | 'audit' | 'all';
}

// Reusable Pagination Bar Component supporting 10, 20, 50, 100 items per page
interface TablePaginationProps {
  totalItems: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (newPage: number) => void;
  onPageSizeChange: (newPageSize: number) => void;
  itemUnitName: string;
}

const TablePagination: React.FC<TablePaginationProps> = ({
  totalItems,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemUnitName,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIdx = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, currentPage * pageSize);

  return (
    <div className="px-4 py-1.5 bg-[#f8fafc] border-t border-[#dbe3eb] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 shrink-0">
      {/* Total Count Info */}
      <div className="font-mono text-slate-500">
        共 <strong className="text-slate-800">{totalItems}</strong> {itemUnitName} · 当前显示 {startIdx}-{endIdx} 条 · 第 <strong className="text-[#1b65b9]">{currentPage}</strong> / {totalPages} 页
      </div>

      {/* Center & Right: Navigation Controls + Page Size Selector */}
      <div className="flex items-center gap-3">
        {/* Page Size Selector (Explicitly supports 50 and 100 items as requested) */}
        <div className="flex items-center gap-1.5 font-medium">
          <span className="text-slate-500 text-[11px]">每页显示:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="bg-white border border-slate-300 rounded px-2 py-0.5 text-xs text-slate-700 font-mono focus:outline-none focus:border-[#1b65b9]"
          >
            <option value={10}>10 条/页</option>
            <option value={20}>20 条/页</option>
            <option value={50}>50 条/页 (推荐)</option>
            <option value={100}>100 条/页</option>
          </select>
        </div>

        {/* Previous / Next buttons */}
        <div className="flex items-center gap-1">
          <button
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className={`px-2 py-0.5 rounded border text-xs font-medium flex items-center gap-0.5 transition-colors ${
              currentPage <= 1
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>上一页</span>
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
            .map((p, idx, arr) => {
              const prev = arr[idx - 1];
              const showEllipsis = prev && p - prev > 1;
              return (
                <React.Fragment key={p}>
                  {showEllipsis && <span className="px-1 text-slate-400">...</span>}
                  <button
                    onClick={() => onPageChange(p)}
                    className={`w-6 h-6 rounded text-xs font-mono font-bold border transition-colors ${
                      currentPage === p
                        ? 'bg-[#1b65b9] text-white border-[#1b65b9]'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                </React.Fragment>
              );
            })}

          <button
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className={`px-2 py-0.5 rounded border text-xs font-medium flex items-center gap-0.5 transition-colors ${
              currentPage >= totalPages
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <span>下一页</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

const TYPE_BADGE: Record<number, { label: string; cls: string }> = {
  1: { label: '目录', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  2: { label: '菜单', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  3: { label: '按钮', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

interface PermTreeNodeProps {
  node: PermissionNode;
  depth: number;
  checkedSet: ReadonlySet<number>;
  expandedSet: ReadonlySet<number>;
  onToggle: (node: PermissionNode, on: boolean) => void;
  onToggleExpand: (id: number) => void;
}

/** 权限树一行：复选框 + 展开箭头 + 名称 + 类型徽标 + 权限字符；子级缩进 */
export const PermTreeNode: React.FC<PermTreeNodeProps> = ({
  node,
  depth,
  checkedSet,
  expandedSet,
  onToggle,
  onToggleExpand,
}) => {
  const { checked, indeterminate } = permissionNodeState(node, checkedSet);
  const hasChildren = (node.children?.length ?? 0) > 0;
  const expanded = expandedSet.has(node.id);
  const badge = TYPE_BADGE[node.type] ?? { label: '权限', cls: 'bg-slate-100 text-slate-600 border-slate-200' };

  return (
    <div>
      <div
        className={`flex items-center gap-1.5 py-1 px-2 rounded ${checked ? 'bg-blue-50/60' : 'hover:bg-slate-50'}`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggleExpand(node.id)}
            className="shrink-0 text-slate-400 hover:text-slate-600 p-0.5"
            title={expanded ? '收起子权限' : '展开子权限'}
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}
        <input
          type="checkbox"
          checked={checked}
          ref={el => {
            if (el) el.indeterminate = indeterminate;
          }}
          onChange={e => onToggle(node, e.target.checked)}
          className="rounded text-[#1b65b9] shrink-0"
        />
        <span className="font-semibold text-[11px] text-slate-800 truncate">{node.name}</span>
        <span className={`px-1.5 py-0 rounded text-[10px] font-semibold border shrink-0 ${badge.cls}`}>
          {badge.label}
        </span>
        {node.perms && (
          <span className="font-mono text-[10px] text-slate-400 truncate">{node.perms}</span>
        )}
      </div>
      {hasChildren && expanded && (
        <div>
          {node.children!.map(child => (
            <PermTreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              checkedSet={checkedSet}
              expandedSet={expandedSet}
              onToggle={onToggle}
              onToggleExpand={onToggleExpand}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const UserManagement: React.FC<UserManagementProps> = ({
  currentUser,
  allUsers,
  userTotal,
  onLoadUsers,
  roleMemberCounts = {},
  rolePageRoles,
  roleTotal,
  onLoadRolesPage,
  auditLogs,
  auditTotal,
  onLoadAuditLogs,
  onAddUser,
  onUpdateUser,
  onUpdateUserRole,
  onToggleUserStatus,
  roles = [],
  onAddRole,
  onUpdateRolePermissions,
  onDeleteRole,
  initialSection = 'users',
}) => {
  const [activeSection, setActiveSection] = useState<'users' | 'roles' | 'audit' | 'all'>(initialSection);
  
  // Local active roles state
  const [activeRoles, setActiveRoles] = useState<CustomRole[]>(roles);

  // Sync if roles prop changes
  useEffect(() => {
    setActiveRoles(roles);
  }, [roles]);

  // Sync if initialSection changes from sidebar
  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
  }, [initialSection]);


  // 1. User Pagination state
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [userCurrentPage, setUserCurrentPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(20);

  // 2. Role Pagination state
  const [roleSearchTerm, setRoleSearchTerm] = useState('');
  const [roleCurrentPage, setRoleCurrentPage] = useState(1);
  const [rolePageSize, setRolePageSize] = useState(20);

  // 3. Audit Log Pagination state
  const [logFilter, setLogFilter] = useState('');
  const [auditUsernameFilter, setAuditUsernameFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [auditCurrentPage, setAuditCurrentPage] = useState(1);
  const [auditPageSize, setAuditPageSize] = useState(20);
  // 角色表 / 日志表服务端分页由 App 持有；翻页、改条数、搜索都调 App 的 loader 重新拉一页
  const onLoadRolesPageRef = useRef(onLoadRolesPage);
  useEffect(() => { onLoadRolesPageRef.current = onLoadRolesPage; });
  const onLoadAuditLogsRef = useRef(onLoadAuditLogs);
  useEffect(() => { onLoadAuditLogsRef.current = onLoadAuditLogs; });

  // 打开角色管理页时刷新角色表第 1 页（与用户表 mount 时刷新第 1 页保持一致）
  useEffect(() => {
    if (initialSection === 'roles' || initialSection === 'all') {
      onLoadRolesPageRef.current?.({ pageNum: 1, pageSize: 20, keyword: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 打开日志页时刷新日志第 1 页
  useEffect(() => {
    if (initialSection === 'audit' || initialSection === 'all') {
      onLoadAuditLogsRef.current?.({ pageNum: 1, pageSize: 20 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 角色搜索防抖：停 400ms 再调后端（keyword 匹配角色名或 roleKey），同时回到第 1 页
  const roleSearchFirstRun = useRef(true);
  useEffect(() => {
    if (roleSearchFirstRun.current) {
      roleSearchFirstRun.current = false;
      return;
    }
    const t = setTimeout(() => {
      setRoleCurrentPage(1);
      onLoadRolesPageRef.current?.({ pageNum: 1, pageSize: rolePageSize, keyword: roleSearchTerm });
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleSearchTerm]);

  // 日志搜索防抖：操作关键字 -> 后端 action（LIKE 操作动作），操作人 -> 后端 username（LIKE 用户名），同时回到第 1 页
  const auditSearchFirstRun = useRef(true);
  useEffect(() => {
    if (auditSearchFirstRun.current) {
      auditSearchFirstRun.current = false;
      return;
    }
    const t = setTimeout(() => {
      setAuditCurrentPage(1);
      onLoadAuditLogsRef.current?.({
        pageNum: 1,
        pageSize: auditPageSize,
        username: auditUsernameFilter || undefined,
        action: logFilter || undefined,
      });
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logFilter, auditUsernameFilter]);
  // 服务端分页由 App 持有；这里只保留“正在看第几页 / 每页几条 / 搜什么”三个本地状态，
  // 翻页、改条数、搜索都调 onLoadUsers 让 App 重新拉一页
  const onLoadUsersRef = useRef(onLoadUsers);
  useEffect(() => { onLoadUsersRef.current = onLoadUsers; });

  // 打开用户管理页时刷新第 1 页，保证三个实例切换后数据与本地分页状态一致
  // （角色/日志实例不展示用户表，不触发）
  useEffect(() => {
    if (initialSection === 'users' || initialSection === 'all') {
      onLoadUsersRef.current?.({ pageNum: 1, pageSize: 20, keyword: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 搜索防抖：停 400ms 再调后端，避免每敲一个字请求一次；同时回到第 1 页
  const searchFirstRun = useRef(true);
  useEffect(() => {
    if (searchFirstRun.current) {
      searchFirstRun.current = false;
      return;
    }
    const t = setTimeout(() => {
      setUserCurrentPage(1);
      onLoadUsersRef.current?.({ pageNum: 1, pageSize: userPageSize, keyword: userSearchTerm });
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userSearchTerm]);

  // User creation modal
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    username: '',
    email: '',
    password: 'User@123',
    role: 'user' as UserRole,
  });

  // Role creation / permission edit modal
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  // Delete role confirm modal: role waiting for confirmation (null = closed)
  const [pendingDeleteRole, setPendingDeleteRole] = useState<CustomRole | null>(null);
  const [roleForm, setRoleForm] = useState<{
    name: string;
    code: string;
    description: string;
    color: string;
  }>({
    name: '',
    code: '',
    description: '',
    color: '#0284c7',
  });

  // 权限树（与权限管理页同一份后端真实树 GET /api/system/permissions/tree，需 system:permission:view）：
  // 对话框打开时加载一次并缓存；角色表“授权权限预览”也用它把 id 翻成名字
  const [permTree, setPermTree] = useState<PermissionNode[]>([]);
  const [permTreeLoaded, setPermTreeLoaded] = useState(false);
  const [permTreeLoading, setPermTreeLoading] = useState(false);
  const [permTreeError, setPermTreeError] = useState<string | null>(null);
  // 对话框里勾选的完整权限 id 集（保存时原样发给后端，后端整体替换）
  const [checkedPermIds, setCheckedPermIds] = useState<number[]>([]);
  // 树节点展开状态（默认全展开）
  const [expandedPermIds, setExpandedPermIds] = useState<Set<number>>(new Set());
  const [permIdsLoading, setPermIdsLoading] = useState(false);

  const loadPermTree = async (force = false): Promise<PermissionNode[]> => {
    if (permTreeLoaded && !force) return permTree;
    setPermTreeLoading(true);
    setPermTreeError(null);
    try {
      const res = await BizApi.system.getPermissionTree();
      const tree = res.data || [];
      setPermTree(tree);
      setPermTreeLoaded(true);
      setExpandedPermIds(new Set(collectPermissionIds(tree)));
      return tree;
    } catch (e: any) {
      const msg = e?.message || '网络异常';
      setPermTreeError(`权限树加载失败: ${msg}`);
      return [];
    } finally {
      setPermTreeLoading(false);
    }
  };

  // 取某角色的最新完整权限 id（对话框打开 / 重试时用）
  const fetchRolePermIds = async (roleId: string) => {
    setPermIdsLoading(true);
    try {
      const res = await BizApi.system.getRolePermissions(Number(roleId));
      setCheckedPermIds(res.data || []);
    } catch (e: any) {
      setPermTreeError(`角色权限加载失败: ${e?.message || '网络异常'}（请重试，加载成功前无法保存）`);
    } finally {
      setPermIdsLoading(false);
    }
  };

  // 对话框“重新加载”：树和角色权限都重拉
  const reloadPermDialog = async () => {
    setPermTreeError(null);
    setPermTreeLoaded(false);
    await loadPermTree(true);
    if (editingRoleId) await fetchRolePermIds(editingRoleId);
  };

  // Handle Add User：姓名 -> nickname，登录账号 -> username，企业邮箱 -> email（可空）
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserForm.name.trim() || !newUserForm.username.trim() || !newUserForm.password.trim()) return;

    const ok = await onAddUser({
      username: newUserForm.username.trim(),
      password: newUserForm.password,
      nickname: newUserForm.name.trim(),
      email: newUserForm.email.trim() || null,
      roleCode: newUserForm.role,
    });
    if (!ok) return; // 失败时留在弹窗里，错误已由 toast 提示
    setShowAddUserModal(false);
    setNewUserForm({ name: '', username: '', email: '', password: 'User@123', role: 'user' });
  };

  // Edit user modal：用户名只读（登录身份不可改），其余字段可改；密码留空则不修改
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'user' as UserRole,
    status: 1,
  });

  const handleOpenEditUser = (user: UserAccount) => {
    setEditingUser(user);
    setEditUserForm({
      name: user.name,
      email: user.email || '',
      password: '',
      role: user.role,
      status: user.status === 'active' ? 1 : 0,
    });
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !editUserForm.name.trim()) return;
    const ok = await onUpdateUser(editingUser.id, {
      nickname: editUserForm.name.trim(),
      email: editUserForm.email.trim(),
      password: editUserForm.password,
      status: editUserForm.status,
      roleCode: editUserForm.role,
    });
    if (!ok) return; // 失败时留在弹窗里，错误已由 toast 提示
    setEditingUser(null);
  };

  // Open modal for editing role permissions：先拉该角色的最新完整权限 id，再勾上
  const handleOpenEditRole = async (role: CustomRole) => {
    setEditingRoleId(role.id);
    setRoleForm({
      name: role.name,
      code: role.code,
      description: role.description,
      color: role.color,
    });
    setCheckedPermIds([]);
    setPermTreeError(null);
    setShowRoleModal(true);
    void loadPermTree();
    await fetchRolePermIds(role.id);
  };

  // Open modal for creating new role：默认什么都不勾
  const handleOpenCreateRole = () => {
    setEditingRoleId(null);
    setRoleForm({
      name: '',
      code: '',
      description: '',
      color: '#0284c7',
    });
    setCheckedPermIds([]);
    setPermTreeError(null);
    setShowRoleModal(true);
    void loadPermTree();
  };

  // Save role (create or edit permissions)：直接发对话框里勾选的完整权限 id 集，后端整体替换
  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.name.trim()) return;

    // 保存前规范化：半选的父级菜单也要入库，否则只勾按钮、菜单本身没权限，菜单都显示不出来
    const permissionIds = normalizeCheckedIds(permTree, Array.from(new Set(checkedPermIds)));
    if (editingRoleId) {
      // Editing existing role permissions
      const ok = await onUpdateRolePermissions?.(editingRoleId, {
        roleName: roleForm.name.trim(),
        roleKey: roleForm.code.trim(),
        permissionIds,
      });
      if (!ok) return; // 失败时留在弹窗里，错误已由 toast 提示
    } else {
      // Creating new role
      const code = roleForm.code.trim() || `role_${Date.now().toString(36)}`;
      const ok = await onAddRole?.({
        name: roleForm.name.trim(),
        code,
        permissionIds,
      });
      if (!ok) return;
    }

    setShowRoleModal(false);
  };

  // Delete custom role: open the confirm modal first (shows affected user count);
  // the actual delete only runs after the admin confirms in the modal.
  const handleDeleteCustomRole = (roleId: string) => {
    if (currentUser.role !== 'admin') return;
    const role = activeRoles.find(r => r.id === roleId);
    if (!role || role.isSystem) return;
    setPendingDeleteRole(role);
  };

  const confirmDeleteRole = async () => {
    if (!pendingDeleteRole) return;
    const roleId = pendingDeleteRole.id;
    setPendingDeleteRole(null);
    if (onDeleteRole) {
      await onDeleteRole(roleId);
    } else {
      setActiveRoles(prev => prev.filter(r => r.id !== roleId));
    }
  };

  // 1. 服务端分页：allUsers 就是后端返回的当前页（keyword 过滤、id 倒序都在后端做），这里不再前端过滤/切片
  const paginatedUsers = allUsers;

  // 2. 服务端分页：rolePageRoles 就是后端返回的当前页（keyword 过滤在后端做），这里不再前端过滤/切片；
  //    没传 rolePageRoles 时回退到旧的本地过滤（防御性兜底）
  const paginatedRoles = rolePageRoles ?? activeRoles.filter(r =>
    !roleSearchTerm ||
    r.name.toLowerCase().includes(roleSearchTerm.toLowerCase()) ||
    r.code.toLowerCase().includes(roleSearchTerm.toLowerCase()) ||
    r.description.toLowerCase().includes(roleSearchTerm.toLowerCase())
  ).slice(
    (roleCurrentPage - 1) * rolePageSize,
    roleCurrentPage * rolePageSize
  );

  // 3. 服务端分页：auditLogs 就是后端返回的当前页（username/action 过滤在后端做），这里不再前端切片；
  //    角色筛选没有后端参数，只能在当前页内过滤（后端 role 是显示名如“系统管理员”，按包含关系匹配）：
  //    admin -> 含“管理员”，user -> 含“解译/标注”，quality_inspector -> 含“质检”
  const roleMatchesFilter = (roleName: string, filter: string): boolean => {
    if (filter === 'all') return true;
    const r = roleName || '';
    if (filter === 'admin') return r === 'admin' || r.includes('管理员');
    if (filter === 'user') return r === 'user' || r.includes('解译') || r.includes('标注');
    if (filter === 'quality_inspector') return r === 'quality_inspector' || r.includes('质检');
    return true;
  };
  const paginatedLogs = auditLogs.filter(log => roleMatchesFilter(log.role, roleFilter));

  // 角色表“授权权限预览”：权限 id -> 名称（树加载成功后才有名字，否则只显示数量）
  const permNameById = React.useMemo(
    () => (permTreeLoaded ? permissionNameMap(permTree) : new Map<number, string>()),
    [permTree, permTreeLoaded],
  );

  const checkedPermSet = React.useMemo(() => new Set(checkedPermIds), [checkedPermIds]);

  const toggleExpandedPerm = (id: number) => {
    setExpandedPermIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#f0f4f8] text-slate-800 overflow-y-auto p-3 space-y-3 select-none">
      {/* MODULE 1: 用户管理列表 (User Management Table with Pagination) */}
      {(activeSection === 'all' || activeSection === 'users') && (
        <div className="bg-white border border-[#dbe3eb] rounded-xl shadow-2xs overflow-hidden">
          {/* Header & Search */}
          <div className="p-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0]">
            <div>
              <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1b65b9]" />
                <span>用户列表</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                账号基本信息、分配角色与状态管理
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="搜索用户名或邮箱..."
                  value={userSearchTerm}
                  onChange={(e) => setUserSearchTerm(e.target.value)}
                  className="w-56 bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-xs focus:outline-none focus:border-[#1b65b9]"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1.5" />
              </div>
              {currentUser.role === 'admin' && (
                <button
                  onClick={() => setShowAddUserModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1 bg-[#1b65b9] hover:bg-[#15549c] text-white rounded text-xs font-semibold shadow-xs transition-colors shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>添加用户</span>
                </button>
              )}
            </div>
          </div>

          {/* User Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#ebf1f6] text-[#334155] border-b border-[#cbd5e1] font-sans font-medium">
                <tr>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-12 text-center">序号</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-48">用户姓名</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7]">企业邮箱</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-40">系统角色</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-36">最近活跃时间</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] text-center w-24">账号状态</th>
                  {currentUser.role === 'admin' && (
                    <th className="py-1 px-3 text-right w-48">角色与权限操作</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0] text-slate-700">
                {paginatedUsers.map((user, idx) => {
                  const roleObj = activeRoles.find(r => r.code === user.role);
                  const globalIdx = (userCurrentPage - 1) * userPageSize + idx + 1;
                  return (
                    <tr key={user.id} className="hover:bg-[#f1f6fb] transition-colors">
                      <td className="py-1 px-3 text-center font-mono text-slate-400 border-r border-[#e2e8f0]">
                        {globalIdx}
                      </td>
                      <td className="py-1 px-3 font-semibold text-[#1e3a5f] border-r border-[#e2e8f0]">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-[#1b65b9] text-white flex items-center justify-center font-bold text-[10px]">
                            {user.avatar}
                          </div>
                          <span>{user.name}</span>
                          {user.id === currentUser.id && (
                            <span className="text-[10px] bg-blue-100 text-blue-700 px-1 py-0.2 rounded font-semibold">
                              我
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-1 px-3 font-mono text-slate-500 border-r border-[#e2e8f0]">{user.email || '—'}</td>
                      <td className="py-1 px-3 border-r border-[#e2e8f0]">
                        <span 
                          style={{
                            backgroundColor: roleObj ? `${roleObj.color}15` : '#f1f5f9',
                            color: roleObj ? roleObj.color : '#334155',
                            borderColor: roleObj ? `${roleObj.color}40` : '#cbd5e1'
                          }}
                          className="px-2 py-0.5 rounded text-[10px] font-semibold border inline-flex items-center gap-1"
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: roleObj?.color || '#64748b' }} />
                          <span>{roleObj?.name || user.role}</span>
                        </span>
                      </td>
                      <td className="py-1 px-3 text-slate-500 border-r border-[#e2e8f0] text-[11px]">{user.lastActive}</td>
                      <td className="py-1 px-3 text-center border-r border-[#e2e8f0]">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          user.status === 'active' 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                            : 'bg-red-50 text-red-600 border-red-200'
                        }`}>
                          {user.status === 'active' ? '正常启用' : '已停用'}
                        </span>
                      </td>
                      {currentUser.role === 'admin' && (
                        <td className="py-1 px-3 text-right">
                          {user.id !== currentUser.id ? (
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Edit user：姓名/邮箱/角色/状态/密码，用户名只读 */}
                              <button
                                onClick={() => handleOpenEditUser(user)}
                                title="编辑用户"
                                className="px-2 py-0.5 rounded text-[11px] font-semibold transition-colors border bg-white hover:bg-blue-50 text-[#1b65b9] border-[#b9d7f6] flex items-center gap-0.5"
                              >
                                <Edit2 className="w-3 h-3" />
                                编辑
                              </button>
                              {/* Role Selector dropdown */}
                              <select
                                value={user.role}
                                onChange={(e) => onUpdateUserRole(user.id, e.target.value as any)}
                                className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[11px] text-slate-700 focus:outline-none focus:border-[#1b65b9]"
                              >
                                {activeRoles.map(r => (
                                  <option key={r.id} value={r.code}>{r.name}</option>
                                ))}
                              </select>
                              <button
                                onClick={() => onToggleUserStatus(user.id)}
                                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors border ${
                                  user.status === 'active'
                                    ? 'bg-white hover:bg-red-50 text-red-600 border-red-200'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border-transparent'
                                }`}
                              >
                                {user.status === 'active' ? '停用' : '启用'}
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">当前登录会话</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
                {paginatedUsers.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                      未检索到匹配的用户记录
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls：服务端分页，总数用后端 total；翻页/改条数都重新拉一页 */}
          <TablePagination
            totalItems={userTotal ?? allUsers.length}
            currentPage={userCurrentPage}
            pageSize={userPageSize}
            onPageChange={(newPage) => {
              setUserCurrentPage(newPage);
              onLoadUsersRef.current?.({ pageNum: newPage, pageSize: userPageSize, keyword: userSearchTerm });
            }}
            onPageSizeChange={(newSize) => {
              setUserPageSize(newSize);
              setUserCurrentPage(1);
              onLoadUsersRef.current?.({ pageNum: 1, pageSize: newSize, keyword: userSearchTerm });
            }}
            itemUnitName="个用户"
          />
        </div>
      )}

      {/* MODULE 2: 角色管理列表 (Role Management Table with Pagination - matching User Management style) */}
      {(activeSection === 'all' || activeSection === 'roles') && (
        <div className="bg-white border border-[#dbe3eb] rounded-xl shadow-2xs overflow-hidden">
          {/* Header & Search */}
          <div className="p-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0]">
            <div>
              <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-500" />
                <span>角色列表</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                角色信息维护与主菜单子级功能项权限配置
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="搜索角色名称、编码或说明..."
                  value={roleSearchTerm}
                  onChange={(e) => {
                    setRoleSearchTerm(e.target.value);
                    setRoleCurrentPage(1);
                  }}
                  className="w-56 bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-xs focus:outline-none focus:border-[#1b65b9]"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1.5" />
              </div>
              {currentUser.role === 'admin' && (
                <button
                  onClick={handleOpenCreateRole}
                  className="flex items-center gap-1 px-3 py-1 bg-[#1b65b9] hover:bg-[#15549c] text-white rounded text-xs font-semibold shadow-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新建角色</span>
                </button>
              )}
            </div>
          </div>

          {/* Role Table (List view matching User Management) */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#ebf1f6] text-[#334155] border-b border-[#cbd5e1] font-sans font-medium">
                <tr>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-12 text-center">序号</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-48">角色名称</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-36">角色标识 Code</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] text-center w-24">角色类型</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] text-center w-32">拥有权限数</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7]">授权权限预览</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] text-center w-24">关联人员数</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-28">创建时间</th>
                  {currentUser.role === 'admin' && (
                    <th className="py-1 px-3 text-right w-36">操作</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0] text-slate-700">
                {paginatedRoles.map((role, idx) => {
                  const globalIdx = (roleCurrentPage - 1) * rolePageSize + idx + 1;
                  const memberCount = roleMemberCounts[role.code] ?? allUsers.filter(u => u.role === role.code).length;
                  const isSuperAdmin = role.code === 'admin';

                  // 授权预览：用权限树把该角色的权限 id 翻成名字（树还没加载到就只显示数量）
                  const allowedNames = (role.permissionIds || [])
                    .map(id => permNameById.get(id))
                    .filter((n): n is string => Boolean(n));

                  return (
                    <tr key={role.id} className="hover:bg-[#f1f6fb] transition-colors">
                      <td className="py-1 px-3 text-center font-mono text-slate-400 border-r border-[#e2e8f0]">
                        {globalIdx}
                      </td>
                      <td className="py-1 px-3 font-semibold text-[#1e3a5f] border-r border-[#e2e8f0]">
                        <div className="flex items-center gap-1.5">
                          <span 
                            className="w-2.5 h-2.5 rounded-full shrink-0" 
                            style={{ backgroundColor: role.color }} 
                          />
                          <span className="font-bold">{role.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                          {role.description}
                        </div>
                      </td>
                      <td className="py-1 px-3 font-mono text-slate-600 border-r border-[#e2e8f0]">
                        {role.code}
                      </td>
                      <td className="py-1 px-3 text-center border-r border-[#e2e8f0]">
                        {role.isSystem ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            系统内置
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            自定义业务
                          </span>
                        )}
                      </td>
                      <td className="py-1 px-3 text-center font-mono border-r border-[#e2e8f0]">
                        {isSuperAdmin ? (
                          <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 text-[11px]">
                            全部权限（{(role.permissionIds || []).length} 个）
                          </span>
                        ) : (
                          <span className="font-bold text-[#1b65b9] bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-[11px]">
                            已授权 {(role.permissionIds || []).length} 个权限
                          </span>
                        )}
                      </td>
                      <td className="py-1 px-3 border-r border-[#e2e8f0]">
                        <div className="flex flex-wrap gap-1 max-w-xl">
                          {isSuperAdmin ? (
                            <span className="text-[10px] text-slate-500 font-sans">
                              拥有系统全部权限
                            </span>
                          ) : allowedNames.length > 0 ? (
                            <>
                              {allowedNames.slice(0, 4).map(name => (
                                <span
                                  key={name}
                                  className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[10px]"
                                >
                                  {name}
                                </span>
                              ))}
                              {allowedNames.length > 4 && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  +{allowedNames.length - 4}项...
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-sans">
                              {(role.permissionIds || []).length > 0 ? `共 ${(role.permissionIds || []).length} 个权限` : '未授权任何权限'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-1 px-3 text-center font-mono font-semibold text-slate-700 border-r border-[#e2e8f0]">
                        {memberCount} 人
                      </td>
                      <td className="py-1 px-3 text-slate-500 font-mono text-[11px] border-r border-[#e2e8f0]">
                        {role.createdAt}
                      </td>
                      {currentUser.role === 'admin' && (
                        <td className="py-1 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditRole(role)}
                              className="px-2 py-0.5 bg-white hover:bg-slate-50 text-[#1b65b9] border border-blue-200 rounded text-[11px] font-semibold transition-colors flex items-center gap-1 shadow-2xs"
                              title="配置角色权限"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>配置权限</span>
                            </button>
                            {!role.isSystem && (
                              <button
                                onClick={() => handleDeleteCustomRole(role.id)}
                                className="px-2 py-0.5 bg-white hover:bg-red-50 text-red-600 border border-red-200 rounded text-[11px] font-semibold transition-colors flex items-center gap-1"
                                title="删除自定义角色"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>删除</span>
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {paginatedRoles.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400 text-xs">
                      未检索到匹配的角色记录
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls：服务端分页，总数用后端 total；翻页/改条数都重新拉一页 */}
          <TablePagination
            totalItems={roleTotal ?? activeRoles.length}
            currentPage={roleCurrentPage}
            pageSize={rolePageSize}
            onPageChange={(newPage) => {
              setRoleCurrentPage(newPage);
              onLoadRolesPageRef.current?.({ pageNum: newPage, pageSize: rolePageSize, keyword: roleSearchTerm });
            }}
            onPageSizeChange={(newSize) => {
              setRolePageSize(newSize);
              setRoleCurrentPage(1);
              onLoadRolesPageRef.current?.({ pageNum: 1, pageSize: newSize, keyword: roleSearchTerm });
            }}
            itemUnitName="个角色"
          />
        </div>
      )}

      {/* MODULE 3: 用户使用日志列表 (Audit Log Table with Pagination) */}
      {(activeSection === 'all' || activeSection === 'audit') && (
        <div className="bg-white border border-[#dbe3eb] rounded-xl shadow-2xs overflow-hidden">
          {/* Header & Filters */}
          <div className="p-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0]">
            <div>
              <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>用户使用日志</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                记录登录、用户与角色配置等操作
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="搜索操作人用户名..."
                  value={auditUsernameFilter}
                  onChange={(e) => {
                    setAuditUsernameFilter(e.target.value);
                    setAuditCurrentPage(1);
                  }}
                  className="w-36 bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-xs focus:outline-none focus:border-[#1b65b9]"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1.5" />
              </div>
              <div className="relative">
                <input
                  type="text"
                  placeholder="搜索日志操作..."
                  value={logFilter}
                  onChange={(e) => {
                    setLogFilter(e.target.value);
                    setAuditCurrentPage(1);
                  }}
                  className="w-56 bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-xs focus:outline-none focus:border-[#1b65b9]"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1.5" />
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-semibold flex items-center gap-1">
                <Filter className="w-3 h-3" />
                <span>角色筛选:</span>
              </span>
              <button
                onClick={() => { setRoleFilter('all'); setAuditCurrentPage(1); }}
                className={`px-2 py-0.5 rounded ${roleFilter === 'all' ? 'bg-[#1b65b9] text-white font-bold' : 'text-slate-600 hover:bg-slate-200'}`}
              >
                全部角色
              </button>
              <button
                onClick={() => { setRoleFilter('admin'); setAuditCurrentPage(1); }}
                className={`px-2 py-0.5 rounded ${roleFilter === 'admin' ? 'bg-[#1b65b9] text-white font-bold' : 'text-slate-600 hover:bg-slate-200'}`}
              >
                管理员
              </button>
              <button
                onClick={() => { setRoleFilter('user'); setAuditCurrentPage(1); }}
                className={`px-2 py-0.5 rounded ${roleFilter === 'user' ? 'bg-[#1b65b9] text-white font-bold' : 'text-slate-600 hover:bg-slate-200'}`}
              >
                解译标注员
              </button>
              <button
                onClick={() => { setRoleFilter('quality_inspector'); setAuditCurrentPage(1); }}
                className={`px-2 py-0.5 rounded ${roleFilter === 'quality_inspector' ? 'bg-[#1b65b9] text-white font-bold' : 'text-slate-600 hover:bg-slate-200'}`}
              >
                质检工程师
              </button>
            </div>
          </div>

          {/* Audit Logs Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#ebf1f6] text-[#334155] border-b border-[#cbd5e1] font-sans font-medium">
                <tr>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-12 text-center">序号</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-40">时间戳</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-36">操作人</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-28">角色身份</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-48">操作动作</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7] w-52">操作目标</th>
                  <th className="py-1 px-3 border-r border-[#d4dde7]">详细业务参数</th>
                  <th className="py-1 px-3 text-center w-20">执行状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0] text-slate-700 font-mono">
                {paginatedLogs.map((log, idx) => {
                  const globalIdx = (auditCurrentPage - 1) * auditPageSize + idx + 1;
                  return (
                    <tr key={log.id} className="hover:bg-[#f1f6fb] transition-colors">
                      <td className="py-1 px-3 text-center text-slate-400 border-r border-[#e2e8f0]">
                        {globalIdx}
                      </td>
                      <td className="py-1 px-3 text-slate-500 border-r border-[#e2e8f0] text-[11px] whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      <td className="py-1 px-3 font-semibold text-[#1e3a5f] border-r border-[#e2e8f0] font-sans">
                        {log.username}
                      </td>
                      <td className="py-1 px-3 border-r border-[#e2e8f0] font-sans">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          log.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {log.role}
                        </span>
                      </td>
                      <td className="py-1 px-3 font-bold text-slate-800 border-r border-[#e2e8f0] font-sans">
                        {log.action}
                      </td>
                      <td className="py-1 px-3 text-slate-600 border-r border-[#e2e8f0] truncate max-w-[180px]" title={log.target}>
                        {log.target}
                      </td>
                      <td className="py-1 px-3 text-slate-500 border-r border-[#e2e8f0] text-[11px] font-sans">
                        {log.details}
                      </td>
                      <td className="py-1 px-3 text-center font-sans">
                        {log.status === 'success' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>成功</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-red-600 font-semibold">
                            <X className="w-3 h-3" />
                            <span>失败</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {paginatedLogs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                      未检索到符合条件的日志记录
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls：服务端分页，总数用后端 total；翻页/改条数都重新拉一页 */}
          <TablePagination
            totalItems={auditTotal ?? auditLogs.length}
            currentPage={auditCurrentPage}
            pageSize={auditPageSize}
            onPageChange={(newPage) => {
              setAuditCurrentPage(newPage);
              onLoadAuditLogsRef.current?.({
                pageNum: newPage,
                pageSize: auditPageSize,
                username: auditUsernameFilter || undefined,
                action: logFilter || undefined,
              });
            }}
            onPageSizeChange={(newSize) => {
              setAuditPageSize(newSize);
              setAuditCurrentPage(1);
              onLoadAuditLogsRef.current?.({
                pageNum: 1,
                pageSize: newSize,
                username: auditUsernameFilter || undefined,
                action: logFilter || undefined,
              });
            }}
            itemUnitName="条操作日志"
          />
        </div>
      )}

      {/* Modal 1: 新建系统用户 */}
      {showAddUserModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#cbd5e1] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-3.5 bg-[#f1f6fb] border-b border-[#dbe3eb] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#1b65b9]" />
                <span>新增作业人员账号</span>
              </h3>
              <button 
                onClick={() => setShowAddUserModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">用户姓名 / 岗位称谓 *</label>
                <input
                  type="text"
                  required
                  placeholder="例如: 赵技术员 (平台运营组)"
                  value={newUserForm.name}
                  onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">登录账号（用户名） *</label>
                <input
                  type="text"
                  required
                  placeholder="例如: zhao.tech（登录用的账号）"
                  value={newUserForm.username}
                  onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">企业邮箱</label>
                <input
                  type="email"
                  placeholder="例如: zhao.tech@company.com（选填）"
                  value={newUserForm.email}
                  onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">登录密码 *</label>
                <input
                  type="password"
                  required
                  placeholder="默认 User@123，首次登录后请修改"
                  value={newUserForm.password}
                  onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">分配初始系统角色 *</label>
                <select
                  value={newUserForm.role}
                  onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value as any })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                >
                  {activeRoles.map(r => (
                    <option key={r.id} value={r.code}>
                      {r.name} ({r.description})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-600 hover:bg-slate-50 rounded font-semibold"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#1b65b9] hover:bg-[#15549c] text-white rounded font-bold shadow-xs"
                >
                  确认创建账号
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit user modal：用户名只读（登录身份不可改），密码留空则不修改 */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#cbd5e1] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-3.5 bg-[#f1f6fb] border-b border-[#dbe3eb] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-[#1b65b9]" />
                <span>编辑用户账号 · {editingUser.name}</span>
              </h3>
              <button
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditUser} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">用户姓名 / 岗位称谓 *</label>
                <input
                  type="text"
                  required
                  placeholder="例如: 赵技术员 (平台运营组)"
                  value={editUserForm.name}
                  onChange={(e) => setEditUserForm({ ...editUserForm, name: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">登录账号（用户名）</label>
                <input
                  type="text"
                  disabled
                  value={editingUser.username || ''}
                  className="w-full bg-slate-100 border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">企业邮箱</label>
                <input
                  type="email"
                  placeholder="例如: zhao.tech@company.com（留空表示清空）"
                  value={editUserForm.email}
                  onChange={(e) => setEditUserForm({ ...editUserForm, email: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">登录密码</label>
                <input
                  type="password"
                  placeholder="留空则不修改"
                  value={editUserForm.password}
                  onChange={(e) => setEditUserForm({ ...editUserForm, password: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">系统角色 *</label>
                <select
                  value={editUserForm.role}
                  onChange={(e) => setEditUserForm({ ...editUserForm, role: e.target.value as any })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                >
                  {activeRoles.map(r => (
                    <option key={r.id} value={r.code}>
                      {r.name} ({r.description})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">账号状态 *</label>
                <select
                  value={editUserForm.status}
                  onChange={(e) => setEditUserForm({ ...editUserForm, status: Number(e.target.value) })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                >
                  <option value={1}>正常启用</option>
                  <option value={0}>已停用</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-600 hover:bg-slate-50 rounded font-semibold"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#1b65b9] hover:bg-[#15549c] text-white rounded font-bold shadow-xs"
                >
                  保存修改
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: 新建或配置角色权限（后端真实权限树） */}
      {showRoleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#cbd5e1] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-3.5 bg-[#f1f6fb] border-b border-[#dbe3eb] flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-500" />
                <span>{editingRoleId ? `配置角色权限 · ${roleForm.name}` : '新建业务角色'}</span>
              </h3>
              <button 
                onClick={() => setShowRoleModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">角色名称 *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingRoleId && activeRoles.find(r => r.id === editingRoleId)?.isSystem)}
                    placeholder="例如: 平台运营专员"
                    value={roleForm.name}
                    onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                    className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9] disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">角色标识 Code *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingRoleId)}
                    placeholder="例如: role_qc_lead"
                    value={roleForm.code}
                    onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                    className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:border-[#1b65b9] disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">角色职责描述</label>
                <input
                  type="text"
                  placeholder="说明此角色在生产环境中的权限职责与作业范围..."
                  value={roleForm.description}
                  onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              {/* 权限配置：后端真实权限树（与权限管理页同一份数据），全部 plain checkbox */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-slate-800 font-bold">
                    权限配置 (已授权 {checkedPermIds.length} 个权限) *
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckedPermIds(collectPermissionIds(permTree))}
                      className="text-[11px] text-[#1b65b9] hover:underline font-semibold"
                    >
                      全选
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setCheckedPermIds([])}
                      className="text-[11px] text-slate-500 hover:underline"
                    >
                      清空勾选
                    </button>
                  </div>
                </div>

                <div className="border border-[#cbd5e1] rounded-lg p-3 bg-slate-50/50 max-h-72 overflow-y-auto">
                  {permTreeLoading || permIdsLoading ? (
                    <div className="py-6 text-center text-slate-400">正在加载权限树…</div>
                  ) : permTreeError ? (
                    <div className="py-4 text-center">
                      <div className="text-red-600 mb-2">{permTreeError}</div>
                      <button
                        type="button"
                        onClick={() => void reloadPermDialog()}
                        className="text-[11px] text-[#1b65b9] hover:underline font-semibold"
                      >
                        重新加载
                      </button>
                    </div>
                  ) : permTree.length === 0 ? (
                    <div className="py-6 text-center text-slate-400">暂无权限数据</div>
                  ) : (
                    permTree.map(node => (
                      <PermTreeNode
                        key={node.id}
                        node={node}
                        depth={0}
                        checkedSet={checkedPermSet}
                        expandedSet={expandedPermIds}
                        onToggle={(n, on) => setCheckedPermIds(prev => togglePermissionIds(prev, n, on))}
                        onToggleExpand={toggleExpandedPerm}
                      />
                    ))
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowRoleModal(false)}
                  className="px-3.5 py-1.5 border border-slate-300 text-slate-600 hover:bg-slate-50 rounded font-semibold"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={permTreeLoading || permIdsLoading || permTreeError !== null}
                  className="px-4 py-1.5 bg-[#1b65b9] hover:bg-[#15549c] text-white rounded font-bold shadow-xs disabled:bg-slate-300 disabled:cursor-not-allowed"
                >
                  保存权限配置
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {pendingDeleteRole && (() => {
        const deleteMemberCount = roleMemberCounts[pendingDeleteRole.code]
          ?? allUsers.filter(u => u.role === pendingDeleteRole.code).length;
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl border border-[#cbd5e1] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="px-5 py-3.5 bg-[#fef2f2] border-b border-[#fecaca] flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#991b1b] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  <span>删除角色</span>
                </h3>
                <button
                  onClick={() => setPendingDeleteRole(null)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  ✕
                </button>
              </div>

              <div className="p-5 space-y-3 text-xs text-slate-700">
                <p>
                  确定删除角色 <span className="font-bold text-slate-900">{pendingDeleteRole.name}</span>
                  <span className="font-mono text-slate-500">（{pendingDeleteRole.code}）</span> 吗？
                </p>
                {deleteMemberCount > 0 ? (
                  <p>
                    该角色当前有 <span className="font-bold text-red-600">{deleteMemberCount} 名用户</span>，
                    删除后这些用户将失去该角色的权限；如果这是他们的唯一角色，
                    他们将没有任何角色（业务页面仍可访问，系统设置将不可见）。
                  </p>
                ) : (
                  <p>该角色当前没有关联用户。</p>
                )}
                <p className="text-slate-500">角色本身和它的权限绑定会被一并删除，此操作不可恢复。</p>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDeleteRole(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-600 hover:bg-slate-50 rounded font-semibold text-xs"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteRole}
                  className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded font-bold shadow-xs text-xs"
                >
                  确认删除
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

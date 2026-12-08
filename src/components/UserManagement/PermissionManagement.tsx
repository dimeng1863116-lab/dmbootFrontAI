import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BizApi, PermissionNode } from '../../services/api';
import {
  ShieldCheck,
  Search,
  Plus,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

/**
 * 权限管理页：权限树形表格 + 新增/编辑/删除。
 * 数据源是 GET /api/system/permissions/tree（整棵树约 14 行，不分页；
 * 后端另有分页查询接口，但树形结构无法干净分页，本页不用它）。
 * 紧凑风格：与系统管理其他列表一致（py-1 行高、p-3 区块头、同色系/边框）。
 */

interface PermissionManagementProps {
  /** App 的 toast 回调（成功/失败提示）；不传则静默 */
  onToast?: (msg: string) => void;
}

const TYPE_META: Record<number, { label: string; cls: string }> = {
  1: { label: '目录', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  2: { label: '菜单', cls: 'bg-blue-50 text-[#1b65b9] border-blue-200' },
  3: { label: '按钮', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};

interface PermForm {
  name: string;
  parentId: number;
  type: number;
  perms: string;
  path: string;
  component: string;
}

const EMPTY_FORM: PermForm = {
  name: '',
  parentId: 0,
  type: 2,
  perms: '',
  path: '',
  component: '',
};

export const PermissionManagement: React.FC<PermissionManagementProps> = ({ onToast }) => {
  const [tree, setTree] = useState<PermissionNode[] | null>(null);
  // 展开状态：默认全部展开（undefined 即展开）；点 chevron 切换
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [searchTerm, setSearchTerm] = useState('');

  // 新增/编辑弹窗
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PermForm>(EMPTY_FORM);

  // onToast 每次渲染都是新引用，放 ref 里避免 loadTree 的依赖抖动导致反复拉取
  const onToastRef = useRef(onToast);
  useEffect(() => { onToastRef.current = onToast; });

  const loadTree = useCallback(async () => {
    try {
      const res = await BizApi.system.getPermissionTree();
      setTree(res.data || []);
    } catch (e: any) {
      onToastRef.current?.(`加载权限树失败: ${e?.message || '网络异常'}`);
      setTree([]);
    }
  }, []);

  useEffect(() => { void loadTree(); }, [loadTree]);

  // 扁平化（含深度与祖先链），供搜索匹配与上级下拉框用
  const flat = useMemo(() => {
    const out: { node: PermissionNode; depth: number; ancestors: number[] }[] = [];
    const walk = (nodes: PermissionNode[], depth: number, ancestors: number[]) => {
      nodes.forEach((n) => {
        out.push({ node: n, depth, ancestors });
        walk(n.children || [], depth + 1, [...ancestors, n.id]);
      });
    };
    walk(tree || [], 0, []);
    return out;
  }, [tree]);

  // 搜索：按名称或权限字符子串匹配（不区分大小写）；
  // 有搜索词时只显示匹配节点及其祖先链，并全部展开
  const matches = useCallback((n: PermissionNode, term: string) => {
    if (!term) return true;
    const t = term.toLowerCase();
    return (n.name || '').toLowerCase().includes(t) || (n.perms || '').toLowerCase().includes(t);
  }, []);

  const subtreeMatches = useCallback((n: PermissionNode, term: string): boolean => {
    if (matches(n, term)) return true;
    return (n.children || []).some((c) => subtreeMatches(c, term));
  }, [matches]);

  const visibleRows = useMemo(() => {
    const term = searchTerm.trim();
    const rows: { node: PermissionNode; depth: number }[] = [];
    const walk = (nodes: PermissionNode[], depth: number) => {
      nodes.forEach((n) => {
        if (term && !subtreeMatches(n, term)) return;
        rows.push({ node: n, depth });
        // 搜索时全部展开；平时按 expanded 状态（默认展开）
        const showChildren = term ? true : expanded[n.id] !== false;
        if (showChildren) walk(n.children || [], depth + 1);
      });
    };
    walk(tree || [], 0);
    return rows;
  }, [tree, expanded, searchTerm, subtreeMatches]);

  // 上级下拉框：目录和菜单可做上级；编辑时排除自己及全部后代（避免循环挂接）
  const parentOptions = useMemo(() => {
    const excluded = new Set<number>();
    if (editingId !== null) {
      excluded.add(editingId);
      flat.forEach(({ node, ancestors }) => {
        if (ancestors.includes(editingId)) excluded.add(node.id);
      });
    }
    return flat.filter(({ node }) => (node.type === 1 || node.type === 2) && !excluded.has(node.id));
  }, [flat, editingId]);

  const toggleExpand = (id: number) => {
    setExpanded((prev) => ({ ...prev, [id]: !(prev[id] !== false) }));
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const handleOpenEdit = (node: PermissionNode) => {
    setEditingId(node.id);
    setForm({
      name: node.name,
      parentId: node.parentId ?? 0,
      type: node.type,
      perms: node.perms || '',
      path: node.path || '',
      component: node.component || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const body = {
      parentId: form.parentId,
      name: form.name.trim(),
      type: form.type,
      perms: form.perms.trim() || null,
      path: form.path.trim() || null,
      component: form.component.trim() || null,
    };
    try {
      if (editingId !== null) {
        await BizApi.system.updatePermission(editingId, body);
        onToastRef.current?.('权限已更新');
      } else {
        await BizApi.system.createPermission(body);
        onToastRef.current?.('权限已新增');
      }
      setShowModal(false);
      await loadTree();
    } catch (err: any) {
      // 失败时留在弹窗里，错误由 toast 提示（与用户/角色弹窗一致）
      onToastRef.current?.(`保存失败: ${err?.message || '网络异常'}`);
    }
  };

  const handleDelete = async (node: PermissionNode) => {
    // 后端删除只删单行不删子节点，子节点会成孤儿从树上消失；有子节点时先拦住
    if ((node.children || []).length > 0) {
      onToastRef.current?.('该权限下还有子权限，请先删除子权限');
      return;
    }
    if (!window.confirm(`确定删除权限“${node.name}”吗？`)) return;
    try {
      await BizApi.system.deletePermission(node.id);
      onToastRef.current?.('权限已删除');
      await loadTree();
    } catch (err: any) {
      onToastRef.current?.(`删除失败: ${err?.message || '网络异常'}`);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#f0f4f8] text-slate-800 overflow-y-auto p-3 space-y-3 select-none">
      <div className="bg-white border border-[#dbe3eb] rounded-xl shadow-2xs overflow-hidden">
        {/* Header & Search */}
        <div className="p-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0]">
          <div>
            <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-violet-600" />
              <span>权限列表</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              目录 / 菜单 / 按钮三级权限树，增删改即时生效（角色分配见角色管理）
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <input
                type="text"
                placeholder="搜索权限名称或字符..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-56 bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-xs focus:outline-none focus:border-[#1b65b9]"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1.5" />
            </div>
            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-1.5 px-3 py-1 bg-[#1b65b9] hover:bg-[#15549c] text-white rounded text-xs font-semibold shadow-xs transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增权限</span>
            </button>
          </div>
        </div>

        {/* Tree Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#ebf1f6] text-[#334155] border-b border-[#cbd5e1] font-sans font-medium">
              <tr>
                <th className="py-1.5 px-3 border-r border-[#d4dde7] w-12 text-center">序号</th>
                <th className="py-1.5 px-3 border-r border-[#d4dde7] w-72">权限名称</th>
                <th className="py-1.5 px-3 border-r border-[#d4dde7] text-center w-20">类型</th>
                <th className="py-1.5 px-3 border-r border-[#d4dde7] w-56">权限字符</th>
                <th className="py-1.5 px-3 border-r border-[#d4dde7] w-48">路由地址</th>
                <th className="py-1.5 px-3 border-r border-[#d4dde7]">组件</th>
                <th className="py-1.5 px-3 text-right w-36">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0] text-slate-700">
              {tree === null && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                    加载中...
                  </td>
                </tr>
              )}
              {tree !== null && visibleRows.map(({ node, depth }, idx) => {
                const meta = TYPE_META[node.type] || { label: `类型${node.type}`, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
                const hasChildren = (node.children || []).length > 0;
                const isExpanded = expanded[node.id] !== false;
                return (
                  <tr key={node.id} className="hover:bg-[#f1f6fb] transition-colors">
                    <td className="py-1 px-3 text-center font-mono text-slate-400 border-r border-[#e2e8f0]">
                      {idx + 1}
                    </td>
                    <td className="py-1 px-3 font-semibold text-[#1e3a5f] border-r border-[#e2e8f0]">
                      <div className="flex items-center gap-1" style={{ paddingLeft: depth * 20 }}>
                        {hasChildren ? (
                          <button
                            onClick={() => toggleExpand(node.id)}
                            className="w-4 h-4 flex items-center justify-center text-slate-400 hover:text-[#1b65b9] shrink-0"
                            title={isExpanded ? '收起' : '展开'}
                          >
                            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          </button>
                        ) : (
                          <span className="w-4 shrink-0" />
                        )}
                        <span>{node.name}</span>
                      </div>
                    </td>
                    <td className="py-1 px-3 text-center border-r border-[#e2e8f0]">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-1 px-3 font-mono text-slate-500 border-r border-[#e2e8f0]">
                      {node.perms || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-1 px-3 font-mono text-slate-500 border-r border-[#e2e8f0]">
                      {node.path || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-1 px-3 font-mono text-slate-500 border-r border-[#e2e8f0]">
                      {node.component || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-1 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(node)}
                          className="px-2 py-0.5 bg-white hover:bg-slate-50 text-[#1b65b9] border border-blue-200 rounded text-[11px] font-semibold transition-colors flex items-center gap-1 shadow-2xs"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>编辑</span>
                        </button>
                        <button
                          onClick={() => handleDelete(node)}
                          disabled={hasChildren}
                          title={hasChildren ? '请先删除子权限' : '删除权限'}
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors flex items-center gap-1 border ${
                            hasChildren
                              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                              : 'bg-white hover:bg-red-50 text-red-600 border-red-200'
                          }`}
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>删除</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {tree !== null && visibleRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                    未检索到匹配的权限记录
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer count */}
        <div className="px-4 py-1.5 bg-[#f8fafc] border-t border-[#dbe3eb] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 shrink-0">
          <div className="font-mono text-slate-500">
            共 <strong className="text-slate-800">{flat.length}</strong> 个权限
            {searchTerm.trim() && (
              <> · 当前显示 <strong className="text-slate-800">{visibleRows.length}</strong> 个</>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#cbd5e1] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-3.5 bg-[#f1f6fb] border-b border-[#dbe3eb] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-violet-600" />
                <span>{editingId !== null ? '编辑权限' : '新增权限'}</span>
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">权限名称 *</label>
                <input
                  type="text"
                  required
                  placeholder="例如: 用户管理"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">上级</label>
                  <select
                    value={form.parentId}
                    onChange={(e) => setForm({ ...form, parentId: Number(e.target.value) })}
                    className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                  >
                    <option value={0}>顶级</option>
                    {parentOptions.map(({ node, depth }) => (
                      <option key={node.id} value={node.id}>
                        {'\u00A0\u00A0'.repeat(depth)}{node.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">类型</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: Number(e.target.value) })}
                    className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                  >
                    <option value={1}>目录</option>
                    <option value={2}>菜单</option>
                    <option value={3}>按钮</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">权限字符</label>
                <input
                  type="text"
                  placeholder="例如: system:user:view（目录可空）"
                  value={form.perms}
                  onChange={(e) => setForm({ ...form, perms: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 font-mono text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">路由地址</label>
                <input
                  type="text"
                  placeholder="例如: /system/users（按钮可空）"
                  value={form.path}
                  onChange={(e) => setForm({ ...form, path: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 font-mono text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">组件</label>
                <input
                  type="text"
                  placeholder="例如: UserManagement（按钮可空）"
                  value={form.component}
                  onChange={(e) => setForm({ ...form, component: e.target.value })}
                  className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 font-mono text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-700 hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#1b65b9] hover:bg-[#15549c] text-white rounded text-xs font-semibold"
                >
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

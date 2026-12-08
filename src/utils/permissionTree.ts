import type { PermissionNode } from '../services/api';

/** 收集一棵权限树全部节点的 id */
export function collectPermissionIds(nodes: PermissionNode[]): number[] {
  const out: number[] = [];
  const walk = (list: PermissionNode[]) => {
    for (const n of list) {
      out.push(n.id);
      if (n.children?.length) walk(n.children);
    }
  };
  walk(nodes);
  return out;
}

/** 某节点自身 + 全部后代的 id */
export function descendantPermissionIds(node: PermissionNode): number[] {
  return collectPermissionIds([node]);
}

/**
 * 在已勾选集上切换一个节点：
 * 勾选 -> 自身 + 全部后代都勾上；取消 -> 自身 + 全部后代都取消。
 * 父级状态不在这里算，渲染时由子级勾选情况派生（全勾=勾选，部分勾=半选）。
 */
export function togglePermissionIds(checked: number[], node: PermissionNode, on: boolean): number[] {
  const ids = new Set(checked);
  const desc = descendantPermissionIds(node);
  if (on) {
    desc.forEach(id => ids.add(id));
  } else {
    desc.forEach(id => ids.delete(id));
  }
  return Array.from(ids);
}

/**
 * 节点在已勾选集里的状态：
 * - 叶子：自身在勾选集里即勾选；
 * - 父级：由子级派生——全部后代都勾选即勾选，部分后代勾选即半选。
 *   （父级自己的 id 不参与判定：逐个勾满子项时父级也应显示勾选。）
 */
export function permissionNodeState(
  node: PermissionNode,
  checked: ReadonlySet<number>,
): { checked: boolean; indeterminate: boolean } {
  const children = node.children || [];
  if (children.length === 0) {
    return { checked: checked.has(node.id), indeterminate: false };
  }
  const desc = collectPermissionIds(children);
  const hit = desc.filter(id => checked.has(id)).length;
  if (hit === 0) return { checked: false, indeterminate: false };
  if (hit === desc.length) return { checked: true, indeterminate: false };
  return { checked: false, indeterminate: true };
}

/**
 * 保存前规范化勾选集：半选的父级也要入库。
 * 后端按权限字符做菜单/按钮鉴权，父级菜单节点（如 system:user:view）不在角色里，
 * 即使用户勾了它下面的按钮，菜单也不会显示。所以只要某节点的子树里有任何勾选，
 * 该节点自身 id 就要进保存的集合（全勾 + 半选都算）。
 */
export function normalizeCheckedIds(nodes: PermissionNode[], checked: number[]): number[] {
  const set = new Set(checked);
  const out = new Set<number>();
  const walk = (list: PermissionNode[]): boolean => {
    let any = false;
    for (const n of list) {
      const selfHit = set.has(n.id);
      const childHit = n.children?.length ? walk(n.children) : false;
      if (selfHit || childHit) {
        out.add(n.id);
        any = true;
      }
    }
    return any;
  };
  walk(nodes);
  return Array.from(out);
}

/** id -> 权限名称（角色表“授权权限预览”用） */
export function permissionNameMap(nodes: PermissionNode[]): Map<number, string> {
  const map = new Map<number, string>();
  const walk = (list: PermissionNode[]) => {
    for (const n of list) {
      map.set(n.id, n.name);
      if (n.children?.length) walk(n.children);
    }
  };
  walk(nodes);
  return map;
}

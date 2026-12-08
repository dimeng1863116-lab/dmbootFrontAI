# dmbootFrontAI

dmbootAI 的前端应用（PC Web）。基础脚手架由 dmbootFront 剥离迁移而来，
仅保留登录鉴权、RBAC 权限菜单、系统管理（用户 / 角色 / 权限 / 审计）与
企业级布局，业务模块在此基础上逐步接入。

## 技术栈

- React 19 + TypeScript，Vite 5 构建
- Tailwind CSS 4（`@tailwindcss/vite`），lucide-react 图标
- 无路由库：视图切换由 `App.tsx` 的状态驱动（`activeViewId` + 标签页）
- 无状态管理库：React hooks（`useState` / `useEffect` / `useCallback`）
- HTTP：`src/services/api.ts` 的 fetch 封装 `httpRequest`（自动附带 Bearer token、
  统一解析后端 `{ code, message, data }` 响应），开发环境经 Vite 代理
  `/api/v1/biz` -> SpringBoot 后端 `:8080/api`

## 开发

```bash
npm install --legacy-peer-deps
npm run dev        # http://localhost:3000
npm run lint       # tsc --noEmit
npm run build
```

后端地址默认 `http://localhost:8080`，可通过环境变量
`VITE_SPRINGBOOT_API_URL` 覆盖（见 `.env.example`）。

## 新增业务页面（三处同步）

1. `src/constants/views.ts`：登记视图 id、所需权限字符（`VIEW_PERMS`）与标题（`VIEW_METADATA`）
2. `src/components/EnterpriseLayout/EnterpriseSidebar.tsx`：在 `menuGroups` 加菜单项（`perm` 与上一步一致）
3. `src/components/Workspace.tsx`：按 `activeViewId` 加渲染分支

业务接口加到 `src/services/api.ts` 的 `BizApi` 下，复用 `httpRequest` 即可；
后端权限字符在系统管理的权限页维护，角色授权在角色管理页完成。

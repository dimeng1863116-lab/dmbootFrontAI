// Add audit log helper：已改为 no-op。审计日志现在由服务端在登录与用户/角色/权限 CRUD 时写入，
// 前端再往服务端分页的列表里插本地记录会造成重复、总数对不上；调用处保留不动。
// 注意：纯界面操作目前服务端不记日志，审计页只展示服务端已有的记录。
export const addAuditLog = (_action: string, _target: string, _details: string): void => {
  // no-op: audit trail is server-side now (see SysAuditLogController / AuditLogService)
};

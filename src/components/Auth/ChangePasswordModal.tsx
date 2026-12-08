import React, { useState } from 'react';
import { Key } from 'lucide-react';
import { BizApi } from '../../services/api';

interface ChangePasswordModalProps {
  onClose: () => void;
  showToast: (msg: string) => void;
}

/**
 * 修改密码（自助）：凭旧密码改自己的登录密码。
 * 校验：三项必填、新密码至少 8 位、新密码不能与旧密码相同、两次新密码一致；
 * 旧密码错误时后端返回 400，httpRequest 会抛错，这里展示后端 message。
 */
export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ onClose, showToast }) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword || !confirmPassword) {
      setError('请填写全部三项');
      return;
    }
    if (newPassword.length < 8) {
      setError('新密码至少 8 位');
      return;
    }
    if (newPassword === oldPassword) {
      setError('新密码不能与旧密码相同');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('两次输入的新密码不一致');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await BizApi.auth.changePassword({ oldPassword, newPassword });
      if (res.code !== 200) throw new Error(res.message || '修改失败');
      showToast('密码修改成功');
      onClose();
    } catch (err: any) {
      setError(err?.message || '网络异常');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-[#cbd5e1] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-3.5 bg-[#f1f6fb] border-b border-[#dbe3eb] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#1e3a5f] flex items-center gap-2">
            <Key className="w-4 h-4 text-[#1b65b9]" />
            <span>修改密码</span>
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-600 font-semibold mb-1">旧密码 *</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="输入当前登录密码"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
            />
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1">新密码 *</label>
            <input
              type="password"
              required
              autoComplete="new-password"
              placeholder="至少 8 位，不能与旧密码相同"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
            />
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1">确认新密码 *</label>
            <input
              type="password"
              required
              autoComplete="new-password"
              placeholder="再输入一次新密码"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-white border border-[#cbd5e1] rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#1b65b9]"
            />
          </div>

          {error && (
            <div className="text-red-600 bg-red-50 border border-red-200 rounded px-3 py-1.5">{error}</div>
          )}

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 border border-slate-300 text-slate-600 hover:bg-slate-50 rounded font-semibold"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 bg-[#1b65b9] hover:bg-[#15549c] text-white rounded font-bold shadow-xs disabled:bg-slate-300 disabled:cursor-not-allowed"
            >
              {saving ? '提交中…' : '确认修改'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

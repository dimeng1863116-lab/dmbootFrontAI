import React, { useState } from 'react';
import { UserAccount, UserRole } from '../../types';
import { BizApi, mapBackendUserToAccount, saveAuth } from '../../services/api';
import {
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  Globe2
} from 'lucide-react';

interface LoginPageProps {
  onLogin: (user: UserAccount, permissions: string[]) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  // 验证码：默认不显示；同一用户名连续登录失败 5 次后，后端在 401 里带 captchaRequired=true 才出现
  const [showCaptcha, setShowCaptcha] = useState(false);
  const [captchaId, setCaptchaId] = useState('');
  const [captchaImage, setCaptchaImage] = useState('');
  const [captchaText, setCaptchaText] = useState('');

  // 拉一张新验证码（点击图片也可刷新；验证码 4 字符、5 分钟一次有效）
  const refreshCaptcha = async () => {
    try {
      const res = await BizApi.auth.getCaptcha();
      if (res.code === 200 && res.data) {
        setCaptchaId(res.data.captchaId);
        setCaptchaImage(res.data.image);
        setCaptchaText('');
      }
    } catch {
      // 拉取失败时留空，点图片可再试一次
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);

    try {
      // 真实登录：SpringBoot 后端 /api/auth/login（代理 /api/v1/biz/auth/login）
      // 后端返回 { token, user, permissions }，密码错误时抛错进 catch
      const res = await BizApi.auth.login({
        username: username.trim(),
        password,
        ...(showCaptcha ? { captchaId, captcha: captchaText.trim() } : {}),
      });
      if (res.code !== 200 || !res.data?.token) {
        throw new Error(res.message || '登录失败');
      }
      // 登录成功：清掉验证码状态
      setShowCaptcha(false);
      setCaptchaId('');
      setCaptchaImage('');
      setCaptchaText('');
      saveAuth(res.data.token, res.data.permissions || [], rememberMe);
      onLogin(mapBackendUserToAccount(res.data.user), res.data.permissions || []);
    } catch (err: any) {
      // 后端连不上时 fetch 会抛 TypeError，文案要让人看懂
      const msg = String(err?.message || '');
      setErrorMsg(
        msg.includes('Failed to fetch') || msg.includes('NetworkError')
          ? '连不上后端服务：请确认 SpringBoot 已启动（默认 localhost:8080）且前端 dev server 代理正常'
          : msg || '登录失败，请检查账号密码'
      );
      // 同一用户名连续失败 5 次后，后端在 401 里带 data.captchaRequired=true：
      // 展示验证码并拉一张新的（验证码一次有效，每次失败都要换一张）
      if (err?.data?.captchaRequired) {
        setShowCaptcha(true);
        void refreshCaptcha();
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickPreset = (role: UserRole) => {
    setSelectedRole(role);
    // 填后端种子账号（data.sql）：admin / Admin@123，user / User@123
    if (role === 'admin') {
      setUsername('admin');
      setPassword('Admin@123');
    } else {
      setUsername('user');
      setPassword('User@123');
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#edf3f8] flex flex-col justify-between text-slate-800 font-sans select-none relative overflow-hidden">
      {/* Subtle Background Geometric Grid */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-[0.035]"
        style={{
          backgroundImage: `radial-gradient(#1b65b9 1px, transparent 1px), radial-gradient(#1b65b9 1px, #edf3f8 1px)`,
          backgroundSize: '28px 28px',
          backgroundPosition: '0 0, 14px 14px',
        }}
      />

      {/* Top Simple Brand Bar */}
      <header className="h-14 px-8 border-b border-[#d8e2ed] bg-white/80 backdrop-blur-md flex items-center justify-between z-10 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#1b65b9] flex items-center justify-center text-white font-bold text-xs shadow-xs">
            D
          </div>
          <span className="font-bold text-base tracking-tight text-[#1e3a5f]">
            DM AI <span className="font-normal text-[#1b65b9]">Platform</span>
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-[#1b65b9] border border-blue-200 font-semibold ml-1">
            智能应用平台
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 font-mono">
          <span className="flex items-center gap-1">
            <Globe2 className="w-3.5 h-3.5 text-blue-600" />
            <span></span>
          </span>
          <span className="text-slate-300">|</span>
          <span></span>
        </div>
      </header>

      {/* Main Login Card Center */}
      <div className="flex-1 flex items-center justify-center p-6 z-10">
        <div className="w-full max-w-4xl bg-white border border-[#d6e0eb] rounded-2xl shadow-xl overflow-hidden flex flex-col md:flex-row">
          {/* Left Hero Side Banner */}
          <div className="w-full md:w-5/12 bg-linear-to-br from-[#1e3a5f] via-[#1b508f] to-[#144275] p-8 text-white flex flex-col justify-between relative overflow-hidden">
            {/* Background Graphic Rings */}
            <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full border border-white/10 pointer-events-none" />
            <div className="absolute -left-16 -bottom-16 w-56 h-56 rounded-full border border-white/10 pointer-events-none" />

            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-xs text-[11px] font-medium text-sky-200 border border-white/15 mb-4">
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>统一身份认证与权限管理</span>
              </div>
              
              <h2 className="text-2xl font-bold tracking-tight leading-snug">
                智能应用<br />统一工作台
              </h2>

              <p className="text-xs text-blue-100/80 mt-3 leading-relaxed">
                
              </p>
            </div>

      

            <div className="pt-4 border-t border-white/10 text-[11px] text-blue-200/70 font-mono">
              安全合规 · RBAC 细粒度角色与操作审计日志
            </div>
          </div>

          {/* Right Login Form */}
          <div className="w-full md:w-7/12 p-8 md:p-10 flex flex-col justify-between bg-white">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-bold text-[#1e3a5f]">系统身份验证</h3>
                  <p className="text-xs text-slate-500 mt-0.5">请输入您的机构授权账号或选用演示身份登录</p>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#f0f5fa] border border-[#d8e3ed] flex items-center justify-center text-[#1b65b9]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>

              {/* Quick Preset Buttons */}
         

              {/* Form Inputs */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {errorMsg && (
                  <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">系统账号 </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="例: admin@geoyolo.rs.org"
                      className="w-full bg-[#fcfdfe] border border-[#cbd5e1] rounded-lg pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1b65b9] focus:ring-1 focus:ring-[#1b65b9]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">登录密码</label>
                    <span className="text-[11px] text-[#1b65b9] hover:underline cursor-pointer">
                      重置密码
                    </span>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-[#fcfdfe] border border-[#cbd5e1] rounded-lg pl-9 pr-9 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1b65b9] focus:ring-1 focus:ring-[#1b65b9]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-300 text-[#1b65b9] focus:ring-[#1b65b9]"
                    />
                    <span>记住凭证</span>
                  </label>
                
                </div>

                {showCaptcha && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">验证码（连续失败多次后出现，点击图片可换一张）</label>
                    <div className="flex items-center gap-2">
                      <img
                        src={captchaImage}
                        alt="验证码"
                        onClick={() => void refreshCaptcha()}
                        title="点击换一张"
                        className="h-9 w-28 rounded-lg border border-[#cbd5e1] cursor-pointer bg-white object-cover shrink-0"
                      />
                      <input
                        type="text"
                        value={captchaText}
                        onChange={(e) => setCaptchaText(e.target.value)}
                        placeholder="请输入图片中的字符"
                        required={showCaptcha}
                        autoComplete="off"
                        className="flex-1 bg-[#fcfdfe] border border-[#cbd5e1] rounded-lg px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1b65b9] focus:ring-1 focus:ring-[#1b65b9]"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#1b65b9] hover:bg-[#15549c] active:bg-[#10437d] text-white rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer mt-2"
                >
                  {isLoading ? (
                    <span>正在进行机构权限鉴权...</span>
                  ) : (
                    <>
                      <span>进入系统工作台</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>

            <div className="pt-6 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
              <span> v0.0.1 </span>
              <span>© 2026 </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <footer className="h-10 border-t border-[#d8e2ed] bg-white/70 backdrop-blur-xs px-8 flex items-center justify-between text-[11px] text-slate-500 z-10 shrink-0">
        <div></div>
        <div className="flex items-center gap-4">
          <span></span>
          <span></span>
        </div>
      </footer>
    </div>
  );
};

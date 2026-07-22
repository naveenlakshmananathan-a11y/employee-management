import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Sparkles, Mail, Lock, User, AlertCircle, ShieldCheck, Sun, Moon } from 'lucide-react';

const Login = () => {
  const { login, register } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Employee');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isSignUp) {
      if (!name || !email || !password || !role) {
        setError('Please fill in all fields');
        return;
      }
      setLoading(true);
      try {
        await register(name, email, password, role);
      } catch (err) {
        setError(err.message || 'Registration failed. Try a different email.');
      } finally {
        setLoading(false);
      }
    } else {
      if (!email || !password) {
        setError('Please fill in all fields');
        return;
      }
      setLoading(true);
      try {
        await login(email, password);
      } catch (err) {
        setError(err.message || 'Invalid email or password');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen w-screen flex items-center justify-center bg-[#070b16] relative overflow-hidden px-4">
      {/* Premium background cosmic glow effects */}
      <div className="absolute top-1/4 left-1/3 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-violet-600/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/3 translate-x-1/2 translate-y-1/2 w-[500px] h-[500px] rounded-full bg-cyan-500/10 blur-[120px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] rounded-full bg-indigo-500/5 blur-[80px] pointer-events-none" />

      {/* Main Container */}
      <div className="w-full max-w-md glass-panel p-8 rounded-3xl shadow-2xl relative z-10 border border-slate-800/80 bg-slate-950/40 backdrop-blur-xl">
        
        {/* Brand/App Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-500 p-3 rounded-2xl text-white shadow-xl shadow-indigo-600/30 mb-4 animate-pulse">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-indigo-100 to-indigo-300 bg-clip-text text-transparent">
            EmpSphere
          </h2>
          <p className="text-xs text-slate-400 mt-2 text-center max-w-xs">
            {isSignUp 
              ? 'Join EmpSphere to collaborate with your team and log work logs' 
              : 'Sign in to track attendance, manage teams, and view goals'}
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="grid grid-cols-2 p-1 bg-slate-900/60 border border-slate-850 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => { setIsSignUp(false); setError(''); }}
            className={`py-2 rounded-lg text-xs font-bold transition-all ${
              !isSignUp 
                ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setIsSignUp(true); setError(''); }}
            className={`py-2 rounded-lg text-xs font-bold transition-all ${
              isSignUp 
                ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 flex items-start gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p className="leading-relaxed">{error}</p>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Name Field (Sign Up Only) */}
          {isSignUp && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                Full Name
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                  <User className="h-5 w-5" />
                </span>
                <input
                  type="text"
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 rounded-xl glass-input text-slate-255 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-slate-600"
                  required
                />
              </div>
            </div>
          )}

          {/* Email Field */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                <Mail className="h-5 w-5" />
              </span>
              <input
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-11 pr-4 py-3 rounded-xl glass-input text-slate-255 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-slate-600"
                required
              />
            </div>
          </div>

          {/* Password Field */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                <Lock className="h-5 w-5" />
              </span>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-11 pr-4 py-3 rounded-xl glass-input text-slate-255 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-slate-600"
                required
              />
            </div>
          </div>

          {/* Role Picker (Sign Up Only) */}
          {isSignUp && (
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                Sign Up As
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('Employee')}
                  className={`py-3 px-4 rounded-xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all ${
                    role === 'Employee'
                      ? 'border-indigo-500 bg-indigo-500/15 text-white ring-1 ring-indigo-500/20'
                      : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <User className="h-4.5 w-4.5" />
                  <span className="text-xs font-semibold">Employee</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('Team Lead')}
                  className={`py-3 px-4 rounded-xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all ${
                    role === 'Team Lead'
                      ? 'border-indigo-500 bg-indigo-500/15 text-white ring-1 ring-indigo-500/20'
                      : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <ShieldCheck className="h-4.5 w-4.5" />
                  <span className="text-xs font-semibold">Team Lead</span>
                </button>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 mt-4 bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 hover:brightness-110 active:scale-[0.98] text-white font-bold rounded-xl text-sm shadow-xl shadow-indigo-600/30 hover:shadow-indigo-600/50 transition-all duration-300 disabled:opacity-50 disabled:pointer-events-none"
          >
            {loading 
              ? (isSignUp ? 'Creating Account...' : 'Authenticating...') 
              : (isSignUp ? 'Create Workspace Account' : 'Sign In')}
          </button>
        </form>

        {/* Demo Credentials Helper Box (Only in Login mode) */}
        {!isSignUp && (
          <div className="mt-8 pt-6 border-t border-slate-800/40 text-center">
            <p className="text-xs text-slate-500 font-medium">Demo Credentials:</p>
            <div className="mt-2.5 flex flex-wrap justify-center gap-2">
              <span className="px-2.5 py-1 rounded bg-slate-900/55 border border-slate-800/40 text-[10px] text-slate-400 font-mono">
                owner@company.com / admin123 (Owner)
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-900/55 border border-slate-800/40 text-[10px] text-slate-400 font-mono">
                alice@company.com / password123 (Lead)
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-900/55 border border-slate-800/40 text-[10px] text-slate-400 font-mono">
                bob@company.com / password123 (Employee)
              </span>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default Login;


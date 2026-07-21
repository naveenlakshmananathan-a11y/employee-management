import React from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  Users, 
  UserCircle2, 
  Target, 
  Clock, 
  Settings, 
  LogOut,
  Sparkles,
  Sun,
  Moon,
  Monitor
} from 'lucide-react';

const Sidebar = ({ currentView, setCurrentView }) => {
  const { user, logout, theme, changeTheme } = useAuth();
  
  if (!user) return null;

  const isOwner = user.role === 'Owner';
  const isLead = user.role === 'Team Lead';

  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard, roles: ['Owner', 'Team Lead', 'Employee'] },
    { id: 'teams', name: 'Teams', icon: Users, roles: ['Owner', 'Team Lead', 'Employee'] },
    { id: 'employees', name: 'Employees', icon: UserCircle2, roles: ['Owner', 'Team Lead', 'Employee'] },
    { id: 'goals', name: 'Goals', icon: Target, roles: ['Owner', 'Team Lead', 'Employee'] },
    { id: 'attendance', name: 'Attendance', icon: Clock, roles: ['Owner', 'Team Lead', 'Employee'] },
    { id: 'settings', name: 'Settings', icon: Settings, roles: ['Owner', 'Team Lead', 'Employee'] },
  ];

  const filteredItems = menuItems.filter(item => item.roles.includes(user.role));

  const themeOptions = [
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'default', label: 'Default', icon: Monitor },
  ];

  return (
    <aside className="w-64 h-screen fixed left-0 top-0 glass-panel flex flex-col justify-between z-20 border-r border-slate-800">
      <div>
        {/* Logo/Brand Header */}
        <div className="p-6 flex items-center gap-3 border-b border-slate-800/60">
          <div className="bg-indigo-600 p-2 rounded-lg text-white shadow-lg shadow-indigo-500/30">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-bold text-lg bg-gradient-to-r from-white via-indigo-200 to-indigo-400 bg-clip-text text-transparent">
              EmpSphere
            </h1>
            <span className="text-[10px] text-indigo-400 uppercase tracking-wider font-semibold">
              Management
            </span>
          </div>
        </div>

        {/* User Card */}
        <div className="px-6 py-5 border-b border-slate-800/40 bg-slate-900/20">
          <p className="text-sm font-medium text-slate-300 truncate">{user.name}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
              isOwner 
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' 
                : isLead
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
            }`}>
              {user.role}
            </span>
            {user.team_name && (
              <span className="text-[11px] text-slate-500 truncate">
                • {user.team_name}
              </span>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="p-4 space-y-1.5">
          {filteredItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentView(item.id)}
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-300 ${
                  isActive
                    ? 'bg-indigo-600/90 text-white shadow-md shadow-indigo-600/20 scale-[1.02]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 hover:scale-[1.01]'
                }`}
              >
                <Icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`} />
                {item.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Controls: Theme Bar & Log Out */}
      <div className="p-4 border-t border-slate-800/60 space-y-3">
        {/* Quick Theme Switcher */}
        <div className="p-1.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between gap-1">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const isSelected = theme === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => changeTheme(opt.id)}
                title={`Switch to ${opt.label} Theme`}
                className={`flex-1 py-1.5 flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Sign Out */}
        <button
          onClick={logout}
          className="w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-all duration-300"
        >
          <LogOut className="h-4.5 w-4.5" />
          Sign Out
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;

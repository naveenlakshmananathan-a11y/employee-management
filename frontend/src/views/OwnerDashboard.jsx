import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  BarChart as RechartsBarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';
import { 
  Users, 
  UserCheck, 
  TrendingUp, 
  Clock, 
  Building2, 
  Filter,
  Search,
  RefreshCw,
  Dot
} from 'lucide-react';

const OwnerDashboard = () => {
  const { token, apiUrl } = useAuth();
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [goals, setGoals] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [selectedTeam, setSelectedTeam] = useState('');
  const [selectedUser, setSelectedUser] = useState('');
  const [selectedDateRange, setSelectedDateRange] = useState({ start: '', end: '' });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch Users
      const usersRes = await fetch(`${apiUrl}/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const usersData = await usersRes.json();
      setUsers(usersData);

      // 2. Fetch Teams
      const teamsRes = await fetch(`${apiUrl}/teams`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const teamsData = await teamsRes.json();
      setTeams(teamsData);

      // 3. Fetch Goals
      const goalsRes = await fetch(`${apiUrl}/goals`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const goalsData = await goalsRes.json();
      setGoals(goalsData);

      // 4. Fetch Attendance Logs
      const logsRes = await fetch(`${apiUrl}/attendance/logs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const logsData = await logsRes.json();
      setLogs(logsData);
    } catch (err) {
      console.error('Error fetching owner dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Statistics Computations
  const employeesCount = users.filter(u => u.role !== 'Owner').length;
  const teamsCount = teams.length;

  // Active (currently clocked in)
  const activeSessions = logs.filter(l => l.logout_time === null);
  const activeEmployeesCount = activeSessions.length;

  // Calculate Average Hours worked Today
  const todayStr = new Date().toISOString().split('T')[0];
  const logsToday = logs.filter(l => l.date === todayStr);
  const totalHoursToday = logsToday.reduce((sum, l) => sum + (l.total_hours || 0), 0);
  const averageHoursToday = logsToday.length > 0 
    ? (totalHoursToday / logsToday.length).toFixed(1)
    : '0.0';

  // Overall Goal Completion Rate (Average of all goals)
  const averageGoalCompletion = goals.length > 0
    ? Math.round(goals.reduce((sum, g) => sum + g.completion_percentage, 0) / goals.length)
    : 0;

  // Chart 1: Attendance hours over time (last 7 days aggregate)
  const last7DaysData = () => {
    const dataMap = {};
    // Seed last 7 days
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      dataMap[dateStr] = { date: dateStr, hours: 0, sessions: 0 };
    }

    logs.forEach(log => {
      if (dataMap[log.date]) {
        dataMap[log.date].hours += log.total_hours || 0;
        dataMap[log.date].sessions += 1;
      }
    });

    return Object.values(dataMap).map(item => ({
      ...item,
      hours: parseFloat(item.hours.toFixed(1))
    }));
  };

  // Chart 2: Team-wise goal completion %
  const teamGoalCompletionData = () => {
    return teams.map(team => {
      // Find goals assigned directly to this team
      const directTeamGoals = goals.filter(g => g.type === 'team' && g.team_id === team.id);
      
      // Find individual goals of members of this team
      const memberIds = team.members.map(m => m.id);
      const memberGoals = goals.filter(g => g.type === 'individual' && memberIds.includes(g.user_id));

      const allTeamGoals = [...directTeamGoals, ...memberGoals];
      const avgCompletion = allTeamGoals.length > 0
        ? Math.round(allTeamGoals.reduce((sum, g) => sum + g.completion_percentage, 0) / allTeamGoals.length)
        : 0;

      return {
        name: team.name,
        completion: avgCompletion,
        membersCount: team.members.length
      };
    });
  };

  // Filtered Logs
  const getFilteredLogs = () => {
    return logs.filter(log => {
      // Team filter
      if (selectedTeam) {
        const teamUserIds = teams.find(t => t.id === parseInt(selectedTeam, 10))?.members.map(m => m.id) || [];
        if (!teamUserIds.includes(log.user_id)) return false;
      }
      // Employee filter
      if (selectedUser && log.user_id !== parseInt(selectedUser, 10)) {
        return false;
      }
      // Date range filter
      if (selectedDateRange.start && log.date < selectedDateRange.start) return false;
      if (selectedDateRange.end && log.date > selectedDateRange.end) return false;

      return true;
    }).slice(0, 15); // limit to recent 15
  };

  const filteredLogs = getFilteredLogs();

  return (
    <div className="space-y-6">
      
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-white">Owner Admin Console</h1>
          <p className="text-slate-400 text-sm mt-1">Real-time attendance tracking and team goal monitoring</p>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-slate-300 text-sm font-semibold flex items-center gap-2 hover:scale-[1.01] active:scale-[0.99] transition-all"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Stats
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Teams count */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Total Teams</p>
            <h3 className="text-2xl font-bold text-white">{teamsCount}</h3>
          </div>
          <div className="bg-blue-600/10 p-3.5 rounded-xl border border-blue-500/20 text-blue-400">
            <Building2 className="h-6 w-6" />
          </div>
        </div>

        {/* Total employees */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Employees</p>
            <h3 className="text-2xl font-bold text-white">{employeesCount}</h3>
          </div>
          <div className="bg-indigo-600/10 p-3.5 rounded-xl border border-indigo-500/20 text-indigo-400">
            <Users className="h-6 w-6" />
          </div>
        </div>

        {/* Active sessions */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Active Now</p>
            <h3 className="text-2xl font-bold text-white">{activeEmployeesCount}</h3>
          </div>
          <div className="bg-emerald-600/10 p-3.5 rounded-xl border border-emerald-500/20 text-emerald-400">
            <UserCheck className="h-6 w-6" />
          </div>
        </div>

        {/* Goals Progress */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Goal Completion</p>
            <h3 className="text-2xl font-bold text-white">{averageGoalCompletion}%</h3>
          </div>
          <div className="bg-purple-600/10 p-3.5 rounded-xl border border-purple-500/20 text-purple-400">
            <TrendingUp className="h-6 w-6" />
          </div>
        </div>

      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Attendance Hours Chart */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-200">Attendance Hours (Last 7 Days)</h2>
            <p className="text-xs text-slate-400 mt-0.5">Aggregate hours clocked in across all employees</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={last7DaysData()} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <XAxis dataKey="date" stroke="#475569" fontSize={11} tickLine={false} />
                <YAxis stroke="#475569" fontSize={11} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '10px' }}
                  labelStyle={{ color: '#94a3b8', fontWeight: 'bold' }}
                />
                <Line type="monotone" dataKey="hours" stroke="#6366f1" strokeWidth={2.5} activeDot={{ r: 6 }} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Team Goal Completion Chart */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-200">Team Goal Completion Rate</h2>
            <p className="text-xs text-slate-400 mt-0.5">Rolling average of team & member goals by squad</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <RechartsBarChart data={teamGoalCompletionData()} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <XAxis dataKey="name" stroke="#475569" fontSize={11} tickLine={false} />
                <YAxis stroke="#475569" fontSize={11} domain={[0, 100]} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '10px' }}
                  itemStyle={{ color: '#a855f7' }}
                />
                <Bar dataKey="completion" fill="#a855f7" radius={[6, 6, 0, 0]} barSize={36} />
              </RechartsBarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Grid: Live Activity, Team summaries & Custom Attendance Log filter */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Live Attendance / Team Status */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 xl:col-span-1 space-y-5">
          <div className="border-b border-slate-800 pb-3 flex justify-between items-center">
            <h2 className="text-base font-bold text-slate-200 flex items-center gap-2">
              <Clock className="h-4.5 w-4.5 text-indigo-400" />
              Active Shift Logs
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400">
              Live
            </span>
          </div>

          <div className="space-y-3.5 max-h-96 overflow-y-auto pr-1">
            {activeSessions.length === 0 ? (
              <p className="text-xs text-slate-500 italic text-center py-8">
                No active employee sessions currently.
              </p>
            ) : (
              activeSessions.map((session) => {
                const loginTime = new Date(session.login_time);
                const elapsedMin = Math.round((Date.now() - loginTime.getTime()) / (1000 * 60));
                
                return (
                  <div key={session.id} className="glass-card p-3.5 rounded-xl border border-slate-800/80 flex justify-between items-center">
                    <div>
                      <p className="text-xs font-semibold text-slate-200">{session.user_name}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{session.team_name || 'No team'}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-indigo-400 font-mono flex items-center justify-end">
                        <Dot className="h-6 w-6 text-emerald-400 animate-ping -mr-1" />
                        {elapsedMin >= 60 ? `${(elapsedMin / 60).toFixed(1)} hrs` : `${elapsedMin} mins`}
                      </p>
                      <p className="text-[9px] text-slate-500 mt-0.5">
                        In: {loginTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Attendance Filters and History Table */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 xl:col-span-2 space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-3.5">
            <h2 className="text-base font-bold text-slate-200 flex items-center gap-2">
              <Filter className="h-4.5 w-4.5 text-indigo-400" />
              Attendance Report Auditor
            </h2>
            
            {/* Clear filters shortcut */}
            {(selectedTeam || selectedUser || selectedDateRange.start || selectedDateRange.end) && (
              <button
                onClick={() => {
                  setSelectedTeam('');
                  setSelectedUser('');
                  setSelectedDateRange({ start: '', end: '' });
                }}
                className="text-[10px] text-rose-400 hover:text-rose-300 font-semibold"
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* Filters Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-900/20 p-4 rounded-xl border border-slate-800/40">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Filter by Team
              </label>
              <select
                value={selectedTeam}
                onChange={(e) => setSelectedTeam(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg glass-input text-slate-300"
              >
                <option value="">All Teams</option>
                {teams.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Filter by Employee
              </label>
              <select
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg glass-input text-slate-300"
              >
                <option value="">All Employees</option>
                {users.filter(u => u.role !== 'Owner').map(u => (
                  <option key={u.id} value={u.id}>{u.name} ({u.team_name || 'No Team'})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Date Range
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={selectedDateRange.start}
                  onChange={(e) => setSelectedDateRange(prev => ({ ...prev, start: e.target.value }))}
                  className="w-1/2 text-xs p-2 rounded-lg glass-input text-slate-300 font-mono"
                />
                <input
                  type="date"
                  value={selectedDateRange.end}
                  onChange={(e) => setSelectedDateRange(prev => ({ ...prev, end: e.target.value }))}
                  className="w-1/2 text-xs p-2 rounded-lg glass-input text-slate-300 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 font-semibold uppercase tracking-wider">
                  <th className="py-2.5">Employee</th>
                  <th className="py-2.5">Team</th>
                  <th className="py-2.5">Date</th>
                  <th className="py-2.5">Clock In</th>
                  <th className="py-2.5">Clock Out</th>
                  <th className="py-2.5 text-right">Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-slate-500 italic">
                      No logs found matching selection.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => {
                    const clockInTime = new Date(log.login_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    const clockOutTime = log.logout_time 
                      ? new Date(log.logout_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : '-';

                    return (
                      <tr key={log.id} className="hover:bg-slate-900/30 transition-colors">
                        <td className="py-3 px-1">
                          <p className="font-semibold text-slate-200">{log.user_name}</p>
                          <p className="text-[10px] text-slate-400">{log.user_email}</p>
                        </td>
                        <td className="py-3 px-1 text-slate-400">{log.team_name || '-'}</td>
                        <td className="py-3 px-1 font-mono text-slate-400">{log.date}</td>
                        <td className="py-3 px-1 text-slate-400">{clockInTime}</td>
                        <td className="py-3 px-1 text-slate-400">{clockOutTime}</td>
                        <td className="py-3 px-1 text-right font-mono font-bold text-indigo-400">
                          {log.total_hours ? `${log.total_hours.toFixed(2)} hrs` : 'Active'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

    </div>
  );
};

export default OwnerDashboard;

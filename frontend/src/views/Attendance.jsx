import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Calendar, 
  Search, 
  Filter, 
  Clock, 
  User, 
  Users, 
  BarChart,
  RefreshCw
} from 'lucide-react';

const Attendance = () => {
  const { user, token, apiUrl } = useAuth();
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState([]);
  const [teams, setTeams] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedTeam, setSelectedTeam] = useState('');
  const [selectedUser, setSelectedUser] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  const [activeTab, setActiveTab] = useState('daily'); // 'daily' or 'monthly'

  const isOwner = user.role === 'Owner';

  const fetchAttendanceData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch Daily Logs with active filters
      let logsUrl = `${apiUrl}/attendance/logs`;
      const queryParams = [];

      if (isOwner) {
        if (selectedTeam) queryParams.push(`team_id=${selectedTeam}`);
        if (selectedUser) queryParams.push(`user_id=${selectedUser}`);
        if (selectedMonth) queryParams.push(`month=${selectedMonth}`);
        if (selectedYear) queryParams.push(`year=${selectedYear}`);
        if (dateRange.start && dateRange.end) {
          queryParams.push(`start_date=${dateRange.start}`);
          queryParams.push(`end_date=${dateRange.end}`);
        }
      } else {
        if (selectedMonth) queryParams.push(`month=${selectedMonth}`);
        if (selectedYear) queryParams.push(`year=${selectedYear}`);
      }

      if (queryParams.length > 0) {
        logsUrl += `?${queryParams.join('&')}`;
      }

      const logsRes = await fetch(logsUrl, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const logsData = await logsRes.json();
      setLogs(logsRes.ok ? logsData : []);

      // 2. Fetch Monthly Summaries
      let summaryUrl = `${apiUrl}/attendance/summary`;
      const summaryParams = [];
      if (isOwner) {
        if (selectedTeam) summaryParams.push(`team_id=${selectedTeam}`);
        if (selectedYear) summaryParams.push(`year=${selectedYear}`);
        if (selectedMonth) summaryParams.push(`month=${selectedMonth}`);
      } else {
        if (selectedYear) summaryParams.push(`year=${selectedYear}`);
      }

      if (summaryParams.length > 0) {
        summaryUrl += `?${summaryParams.join('&')}`;
      }

      const summaryRes = await fetch(summaryUrl, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const summaryData = await summaryRes.json();
      setSummary(summaryRes.ok ? summaryData : []);

      // 3. Fetch dropdown helper arrays (Owner only)
      if (isOwner && teams.length === 0) {
        const teamsRes = await fetch(`${apiUrl}/teams`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const teamsData = await teamsRes.json();
        setTeams(teamsRes.ok ? teamsData : []);

        const usersRes = await fetch(`${apiUrl}/users`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const usersData = await usersRes.json();
        setEmployees(usersRes.ok ? usersData.filter(u => u.role !== 'Owner') : []);
      }

    } catch (err) {
      console.error('Error fetching attendance logs:', err);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, isOwner, selectedTeam, selectedUser, selectedMonth, selectedYear, dateRange, teams.length]);

  useEffect(() => {
    fetchAttendanceData();
  }, [fetchAttendanceData]);

  const handleResetFilters = () => {
    setSelectedTeam('');
    setSelectedUser('');
    setSelectedMonth('');
    setSelectedYear('');
    setDateRange({ start: '', end: '' });
  };

  const getMonthName = (num) => {
    const date = new Date();
    date.setMonth(num - 1);
    return date.toLocaleString('default', { month: 'long' });
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-white">Attendance Audit Ledger</h1>
          <p className="text-slate-400 text-sm mt-1">
            {isOwner ? 'Audit and compile company-wide attendance reports' : 'Review your personal clock in/out session history'}
          </p>
        </div>
        <button
          onClick={fetchAttendanceData}
          disabled={loading}
          className="px-4 py-2.5 bg-slate-905 hover:bg-slate-800 border border-slate-800 rounded-xl text-slate-300 text-xs font-semibold flex items-center gap-2 transition-all"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Reload Ledger
        </button>
      </div>

      {/* Tabs Switch */}
      <div className="flex border-b border-slate-800">
        <button
          onClick={() => setActiveTab('daily')}
          className={`px-5 py-3 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'daily' 
              ? 'border-indigo-500 text-indigo-400' 
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Daily Clock Logs
        </button>
        <button
          onClick={() => setActiveTab('monthly')}
          className={`px-5 py-3 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'monthly' 
              ? 'border-indigo-500 text-indigo-400' 
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Monthly Summary
        </button>
      </div>

      {/* Filter Panel */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Filter className="h-4 w-4 text-indigo-400" />
            Report Filters
          </h3>
          {(selectedTeam || selectedUser || selectedMonth || selectedYear || dateRange.start || dateRange.end) && (
            <button
              onClick={handleResetFilters}
              className="text-[10px] text-rose-400 hover:text-rose-300 font-semibold"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Owner specific filters */}
          {isOwner && (
            <>
              <div>
                <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1.5">
                  Squad
                </label>
                <select
                  value={selectedTeam}
                  onChange={(e) => setSelectedTeam(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg glass-input text-slate-350"
                >
                  <option value="">All Teams</option>
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1.5">
                  Employee
                </label>
                <select
                  value={selectedUser}
                  onChange={(e) => setSelectedUser(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg glass-input text-slate-350"
                >
                  <option value="">All Employees</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1.5">
              Month
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full text-xs p-2.5 rounded-lg glass-input text-slate-350"
            >
              <option value="">All Months</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                <option key={m} value={m}>{getMonthName(m)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1.5">
              Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full text-xs p-2.5 rounded-lg glass-input text-slate-350"
            >
              <option value="">All Years</option>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
            </select>
          </div>

          {isOwner && activeTab === 'daily' && (
            <div className="sm:col-span-2 lg:col-span-4 border-t border-slate-800/40 pt-3">
              <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1.5">
                Exact Date Range Limit (Overrides Month/Year)
              </label>
              <div className="flex gap-4 max-w-md">
                <input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                  className="w-1/2 p-2 rounded-lg glass-input text-xs text-slate-300 font-mono"
                />
                <input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                  className="w-1/2 p-2 rounded-lg glass-input text-xs text-slate-300 font-mono"
                />
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Tab Contents */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Querying ledgers...</div>
      ) : activeTab === 'daily' ? (
        
        // Tab: Daily Logs
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Clock className="h-4.5 w-4.5 text-indigo-400" />
            Session Clock Logs ({logs.length})
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 font-semibold uppercase tracking-wider">
                  {isOwner && <th className="py-3 px-2">Employee</th>}
                  <th className="py-3 px-2">Date</th>
                  <th className="py-3 px-2">Clock In</th>
                  <th className="py-3 px-2">Clock Out</th>
                  <th className="py-3 px-2 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={isOwner ? 5 : 4} className="py-8 text-center text-slate-500 italic">
                      No clock sessions recorded for selected filters.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => {
                    const loginTime = new Date(log.login_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    const logoutTime = log.logout_time 
                      ? new Date(log.logout_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : '-';

                    return (
                      <tr key={log.id} className="hover:bg-slate-900/30 transition-colors">
                        {isOwner && (
                          <td className="py-3.5 px-2">
                            <p className="font-semibold text-slate-200">{log.user_name}</p>
                            <p className="text-[10px] text-slate-500">{log.team_name || 'No Team'}</p>
                          </td>
                        )}
                        <td className="py-3.5 px-2 font-mono">{log.date}</td>
                        <td className="py-3.5 px-2 text-slate-400">{loginTime}</td>
                        <td className="py-3.5 px-2 text-slate-400">{logoutTime}</td>
                        <td className="py-3.5 px-2 text-right font-mono font-bold text-indigo-400">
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
      ) : (
        
        // Tab: Monthly Summaries
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <BarChart className="h-4.5 w-4.5 text-indigo-400" />
            Monthly Work Summaries ({summary.length})
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 font-semibold uppercase tracking-wider">
                  {isOwner && <th className="py-3 px-2">Employee</th>}
                  <th className="py-3 px-2">Month / Year</th>
                  <th className="py-3 px-2 text-right">Accumulated Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {summary.length === 0 ? (
                  <tr>
                    <td colSpan={isOwner ? 3 : 2} className="py-8 text-center text-slate-500 italic">
                      No monthly summaries compiled yet.
                    </td>
                  </tr>
                ) : (
                  summary.map((row, i) => (
                    <tr key={i} className="hover:bg-slate-900/30 transition-colors">
                      {isOwner && (
                        <td className="py-3.5 px-2">
                          <p className="font-semibold text-slate-200">{row.user_name}</p>
                          <p className="text-[10px] text-slate-500">{row.team_name || 'No Team'}</p>
                        </td>
                      )}
                      <td className="py-3.5 px-2 font-semibold">
                        {getMonthName(row.month)} {row.year}
                      </td>
                      <td className="py-3.5 px-2 text-right font-mono font-bold text-emerald-400">
                        {row.total_hours ? row.total_hours.toFixed(2) : '0.00'} hrs
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};

export default Attendance;

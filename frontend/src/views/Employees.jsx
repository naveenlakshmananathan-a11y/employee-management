import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  UserCircle2, 
  Plus, 
  Trash2, 
  Edit3, 
  Calendar, 
  Clock, 
  Target, 
  X, 
  Search, 
  AlertCircle, 
  CheckCircle2,
  TrendingUp,
  FileSpreadsheet
} from 'lucide-react';

const Employees = () => {
  const { user, token, apiUrl } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [viewingEmpDetail, setViewingEmpDetail] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Employee',
    team_id: ''
  });

  // Employee Detail Stats State
  const [detailLogs, setDetailLogs] = useState([]);
  const [detailGoals, setDetailGoals] = useState([]);
  const [detailStats, setDetailStats] = useState({ daily: [], weekly: 0, monthly: 0 });

  const [feedback, setFeedback] = useState({ error: '', success: '' });

  const isOwner = user.role === 'Owner';

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const empRes = await fetch(`${apiUrl}/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const empData = await empRes.ok ? await empRes.json() : [];
      setEmployees(empData.filter(e => e.role !== 'Owner')); // Hide owner from general list, or show everyone

      const teamsRes = await fetch(`${apiUrl}/teams`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const teamsData = await teamsRes.ok ? await teamsRes.json() : [];
      setTeams(teamsData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Load detailed employee logs & statistics
  const fetchEmployeeDetails = async (emp) => {
    try {
      // 1. Fetch goals for the employee
      const goalsRes = await fetch(`${apiUrl}/goals`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const goalsData = await goalsRes.json();
      const empGoals = goalsData.filter(g => g.user_id === emp.id);
      setDetailGoals(empGoals);

      // 2. Fetch logs for employee
      const logsRes = await fetch(`${apiUrl}/attendance/logs?user_id=${emp.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const logsData = await logsRes.json();
      setDetailLogs(logsData);

      // 3. Compute stats
      // Monthly summary
      const monthlyRes = await fetch(`${apiUrl}/attendance/summary?user_id=${emp.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const monthlyData = await monthlyRes.json();
      const thisMonth = new Date().getMonth() + 1;
      const thisYear = new Date().getFullYear();
      const currentMonthHrs = monthlyData.find(m => m.user_id === emp.id && m.month === thisMonth && m.year === thisYear)?.total_hours || 0;

      // Weekly summary (last 7 days aggregate)
      const now = new Date();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const currentWeekHrs = logsData
        .filter(l => new Date(l.date) >= sevenDaysAgo)
        .reduce((sum, l) => sum + (l.total_hours || 0), 0);

      // Daily list
      const dailyLogs = logsData.slice(0, 7).map(l => ({
        date: l.date,
        hours: l.total_hours || 0,
        login: l.login_time,
        logout: l.logout_time
      }));

      setDetailStats({
        daily: dailyLogs,
        weekly: parseFloat(currentWeekHrs.toFixed(1)),
        monthly: parseFloat(currentMonthHrs.toFixed(1))
      });

      setViewingEmpDetail(emp);
    } catch (err) {
      console.error('Failed to load employee details:', err);
    }
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    setFeedback({ error: '', success: '' });

    if (!formData.name || !formData.email || !formData.password || !formData.role) {
      setFeedback({ error: 'Please fill in all required fields', success: '' });
      return;
    }

    try {
      const payload = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: formData.role,
        team_id: formData.team_id !== '' ? parseInt(formData.team_id, 10) : null
      };

      const res = await fetch(`${apiUrl}/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok) {
        setFeedback({ success: `Employee "${data.name}" added successfully!`, error: '' });
        setShowAddModal(false);
        setFormData({ name: '', email: '', password: '', role: 'Employee', team_id: '' });
        fetchData();
      } else {
        setFeedback({ error: data.error || 'Failed to create employee', success: '' });
      }
    } catch (err) {
      setFeedback({ error: 'Network error', success: '' });
    }
  };

  const handleEditEmployee = async (e) => {
    e.preventDefault();
    setFeedback({ error: '', success: '' });

    try {
      const payload = {
        name: formData.name,
        email: formData.email,
        role: formData.role,
        team_id: formData.team_id !== '' ? parseInt(formData.team_id, 10) : null
      };
      if (formData.password) {
        payload.password = formData.password;
      }

      const res = await fetch(`${apiUrl}/users/${editingEmp.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok) {
        setFeedback({ success: 'Employee updated successfully!', error: '' });
        setEditingEmp(null);
        setFormData({ name: '', email: '', password: '', role: 'Employee', team_id: '' });
        fetchData();
      } else {
        setFeedback({ error: data.error || 'Failed to update employee', success: '' });
      }
    } catch (err) {
      setFeedback({ error: 'Network error', success: '' });
    }
  };

  const handleDeleteEmployee = async (empId) => {
    if (!confirm('Are you sure you want to delete this employee? All their logs and goals will be permanently deleted.')) return;
    setFeedback({ error: '', success: '' });

    try {
      const res = await fetch(`${apiUrl}/users/${empId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ success: 'Employee deleted successfully', error: '' });
        fetchData();
      } else {
        setFeedback({ error: data.error || 'Failed to delete employee', success: '' });
      }
    } catch (err) {
      setFeedback({ error: 'Network error', success: '' });
    }
  };

  const startEdit = (emp) => {
    setEditingEmp(emp);
    setFormData({
      name: emp.name,
      email: emp.email,
      password: '', // blank by default
      role: emp.role,
      team_id: emp.team_id || ''
    });
  };

  const startAdd = () => {
    setShowAddModal(true);
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'Employee',
      team_id: ''
    });
  };

  // Filter list by search query
  const filteredEmployees = employees.filter(emp => 
    emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    emp.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (emp.team_name && emp.team_name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-white">Employee Directory</h1>
          <p className="text-slate-400 text-sm mt-1">Manage staff roles, team placements, and inspect logs</p>
        </div>
        
        {isOwner && (
          <button
            onClick={startAdd}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white text-sm font-semibold flex items-center gap-2 transition-all hover:scale-[1.01]"
          >
            <Plus className="h-4.5 w-4.5" />
            Add Employee
          </button>
        )}
      </div>

      {/* Alerts */}
      {feedback.error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{feedback.error}</span>
        </div>
      )}
      {feedback.success && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{feedback.success}</span>
        </div>
      )}

      {/* Search Filter */}
      <div className="relative max-w-md">
        <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
          <Search className="h-5 w-5" />
        </span>
        <input
          type="text"
          placeholder="Search by name, email, or team..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-11 pr-4 py-2.5 rounded-xl glass-input text-sm text-slate-200"
        />
      </div>

      {/* List */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading directory...</div>
      ) : filteredEmployees.length === 0 ? (
        <div className="text-center py-16 glass-panel rounded-2xl border border-slate-800 text-slate-500">
          No employees found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEmployees.map((emp) => (
            <div key={emp.id} className="glass-panel p-5 rounded-2xl border border-slate-800 flex flex-col justify-between hover:border-slate-700/80 transition-all duration-300">
              
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/40 text-indigo-400">
                    <UserCircle2 className="h-7 w-7" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{emp.name}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">{emp.email}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800/40 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Role</span>
                    <span className={`px-2 py-0.5 mt-1 inline-block rounded-full text-[9px] font-semibold ${
                      emp.role === 'Team Lead' ? 'bg-amber-500/15 text-amber-400 border border-amber-500/25' : 'bg-slate-800 text-slate-300'
                    }`}>
                      {emp.role}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Team</span>
                    <span className="text-slate-300 mt-1.5 block truncate">
                      {emp.team_name || 'Unassigned'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-6 pt-4 border-t border-slate-800/40 flex gap-2">
                <button
                  onClick={() => fetchEmployeeDetails(emp)}
                  className="flex-1 py-2 px-3 rounded-lg bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  View Reports
                </button>
                {isOwner && (
                  <>
                    <button
                      onClick={() => startEdit(emp)}
                      className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold flex items-center justify-center transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteEmployee(emp.id)}
                      className="py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 text-xs font-semibold flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>

            </div>
          ))}
        </div>
      )}

      {/* Modal: Add Employee */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md glass-panel p-6 rounded-2xl border border-slate-800 space-y-4 max-h-[95vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">Create Employee Account</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEmployee} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-200"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="john@company.com"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-200"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  placeholder="password123"
                  value={formData.password}
                  onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-200"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  System Role
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-300"
                >
                  <option value="Employee">Employee (Normal)</option>
                  <option value="Team Lead">Team Lead</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Assign Team (Optional)
                </label>
                <select
                  value={formData.team_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, team_id: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-300"
                >
                  <option value="">No Team / Unassigned</option>
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-sm transition-all"
              >
                Add Employee Account
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Employee */}
      {editingEmp && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md glass-panel p-6 rounded-2xl border border-slate-800 space-y-4 max-h-[95vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">Edit Employee Profile</h3>
              <button onClick={() => setEditingEmp(null)} className="text-slate-400 hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditEmployee} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-200"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="john@company.com"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-200"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  New Password (leave blank to keep current)
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  System Role
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-300"
                >
                  <option value="Employee">Employee (Normal)</option>
                  <option value="Team Lead">Team Lead</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Assign Team
                </label>
                <select
                  value={formData.team_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, team_id: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-300"
                >
                  <option value="">No Team / Unassigned</option>
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-sm transition-all"
              >
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: View Employee Detailed Report (Required by Owner View) */}
      {viewingEmpDetail && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-4xl glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col max-h-[90vh] overflow-hidden space-y-5">
            
            {/* Header */}
            <div className="flex justify-between items-start border-b border-slate-800 pb-4 shrink-0">
              <div>
                <h3 className="text-lg font-bold text-white">{viewingEmpDetail.name}'s Profile Audit</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Role: <strong>{viewingEmpDetail.role}</strong> • Team: <strong>{viewingEmpDetail.team_name || 'None'}</strong>
                </p>
              </div>
              <button onClick={() => setViewingEmpDetail(null)} className="text-slate-400 hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content area: Scrollable */}
            <div className="flex-1 overflow-y-auto space-y-6 pr-1">
              
              {/* Row 1: Key Hours Aggregates */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="glass-card p-4 rounded-xl flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Weekly Shift (7d)</p>
                    <h4 className="text-xl font-bold text-white font-mono">{detailStats.weekly} hrs</h4>
                  </div>
                  <div className="bg-indigo-600/10 p-2.5 rounded-lg text-indigo-400">
                    <Clock className="h-5 w-5" />
                  </div>
                </div>

                <div className="glass-card p-4 rounded-xl flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Monthly Shift (Total)</p>
                    <h4 className="text-xl font-bold text-white font-mono">{detailStats.monthly} hrs</h4>
                  </div>
                  <div className="bg-purple-600/10 p-2.5 rounded-lg text-purple-400">
                    <Calendar className="h-5 w-5" />
                  </div>
                </div>

                <div className="glass-card p-4 rounded-xl flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Assigned Task Goals</p>
                    <h4 className="text-xl font-bold text-white">{detailGoals.length} Goals</h4>
                  </div>
                  <div className="bg-amber-600/10 p-2.5 rounded-lg text-amber-400">
                    <Target className="h-5 w-5" />
                  </div>
                </div>
              </div>

              {/* Row 2: Attendance Daily Calendar Logs */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-indigo-400" />
                  Recent Daily Attendance Log
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-500 font-semibold uppercase">
                        <th className="py-2">Date</th>
                        <th className="py-2">Clock In Time</th>
                        <th className="py-2">Clock Out Time</th>
                        <th className="py-2 text-right">Hours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40">
                      {detailStats.daily.length === 0 ? (
                        <tr>
                          <td colSpan="4" className="py-6 text-center text-slate-500 italic">No attendance records found.</td>
                        </tr>
                      ) : (
                        detailStats.daily.map((dayLog, i) => (
                          <tr key={i} className="hover:bg-slate-900/30">
                            <td className="py-2.5 font-mono text-slate-300">{dayLog.date}</td>
                            <td className="py-2.5 text-slate-400">{new Date(dayLog.login).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                            <td className="py-2.5 text-slate-400">
                              {dayLog.logout 
                                ? new Date(dayLog.logout).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                : 'Active'
                              }
                            </td>
                            <td className="py-2.5 text-right font-mono font-bold text-indigo-400">
                              {dayLog.hours.toFixed(2)} hrs
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Row 3: Goal List & Progress */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Target className="h-4 w-4 text-purple-400" />
                  Individual Goals Progress Audit
                </h4>
                {detailGoals.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-4">No individual goals currently assigned to this user.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {detailGoals.map((goal) => (
                      <div key={goal.id} className="glass-card p-4 rounded-xl border border-slate-800/80 space-y-3">
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <h5 className="text-xs font-bold text-slate-200">{goal.title}</h5>
                            <p className="text-[10px] text-slate-400 mt-1">{goal.description}</p>
                          </div>
                          <span className={`px-2 py-0.5 text-[8px] font-bold rounded-full ${
                            goal.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                            goal.status === 'In Progress' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                            'bg-slate-500/10 text-slate-400'
                          }`}>
                            {goal.status}
                          </span>
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                            <span>Completion</span>
                            <span className="font-mono text-indigo-400 font-bold">{goal.completion_percentage}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${goal.completion_percentage}%` }} />
                          </div>
                        </div>

                        <div className="flex justify-between text-[8px] text-slate-500 border-t border-slate-800/30 pt-1.5">
                          <span>Start: {goal.start_date}</span>
                          <span>Deadline: {goal.deadline}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-800 shrink-0 text-right">
              <button
                onClick={() => setViewingEmpDetail(null)}
                className="py-2 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold border border-slate-800 transition-all"
              >
                Close Audit View
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default Employees;

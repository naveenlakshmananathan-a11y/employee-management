import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Clock, 
  Play, 
  Square, 
  Target, 
  Calendar, 
  Users, 
  CheckCircle2, 
  AlertCircle,
  Activity
} from 'lucide-react';

const EmployeeDashboard = () => {
  const { user, token, clockStatus, clockIn, clockOut, apiUrl } = useAuth();
  const [sessionTime, setSessionTime] = useState('00:00:00');
  const [logs, setLogs] = useState([]);
  const [goals, setGoals] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  // Fetch employee specific data
  const fetchData = useCallback(async () => {
    try {
      // 1. Fetch recent attendance logs
      const logsRes = await fetch(`${apiUrl}/attendance/logs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (logsRes.ok) {
        const logsData = await logsRes.json();
        setLogs(logsData.slice(0, 10)); // Top 10
      }

      // 2. Fetch goals
      const goalsRes = await fetch(`${apiUrl}/goals`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (goalsRes.ok) {
        const goalsData = await goalsRes.json();
        setGoals(goalsData);
      }

      // 3. Fetch team members if user belongs to a team
      if (user.team_id) {
        const teamRes = await fetch(`${apiUrl}/teams`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (teamRes.ok) {
          const teams = await teamRes.json();
          const myTeam = teams.find(t => t.id === user.team_id);
          if (myTeam) {
            setTeamMembers(myTeam.members);
          }
        }
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    }
  }, [apiUrl, token, user.team_id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Session duration timer
  useEffect(() => {
    let timer;
    if (clockStatus.clockedIn && clockStatus.activeLog) {
      const loginTime = new Date(clockStatus.activeLog.login_time).getTime();
      
      const updateTimer = () => {
        const now = Date.now();
        const diffMs = now - loginTime;
        
        const hours = Math.floor(diffMs / (1000 * 60 * 60));
        const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
        
        const formatNum = (num) => String(num).padStart(2, '0');
        setSessionTime(`${formatNum(hours)}:${formatNum(minutes)}:${formatNum(seconds)}`);
      };

      updateTimer();
      timer = setInterval(updateTimer, 1000);
    } else {
      setSessionTime('00:00:00');
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [clockStatus]);

  const handleClockAction = async (action) => {
    setActionError('');
    setActionSuccess('');
    try {
      if (action === 'in') {
        const data = await clockIn();
        setActionSuccess('Clocked in successfully!');
      } else {
        const data = await clockOut();
        setActionSuccess(`Clocked out. Session hours: ${data.total_hours}`);
      }
      fetchData();
    } catch (err) {
      setActionError(err.message || 'Action failed');
    }
  };

  const handleGoalProgressUpdate = async (goalId, newProgress) => {
    setActionError('');
    setActionSuccess('');
    try {
      const res = await fetch(`${apiUrl}/goals/${goalId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ completion_percentage: newProgress })
      });
      const data = await res.json();
      if (res.ok) {
        setGoals(prev => prev.map(g => g.id === goalId ? { ...g, completion_percentage: newProgress, status: data.goal.status } : g));
        setActionSuccess('Goal progress updated!');
      } else {
        setActionError(data.error || 'Failed to update goal');
      }
    } catch (err) {
      console.error(err);
      setActionError('Network error');
    }
  };

  // Group goals
  const individualGoals = goals.filter(g => g.type === 'individual');
  const teamGoals = goals.filter(g => g.type === 'team');

  // Compute stats
  const totalIndividualGoals = individualGoals.length;
  const completedIndividualGoals = individualGoals.filter(g => g.status === 'Completed').length;
  const averageIndividualProgress = totalIndividualGoals > 0 
    ? Math.round(individualGoals.reduce((sum, g) => sum + g.completion_percentage, 0) / totalIndividualGoals)
    : 0;

  const totalTeamGoals = teamGoals.length;
  const averageTeamProgress = totalTeamGoals > 0
    ? Math.round(teamGoals.reduce((sum, g) => sum + g.completion_percentage, 0) / totalTeamGoals)
    : 0;

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gradient-to-r from-slate-900 to-indigo-950 p-6 rounded-2xl border border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white">Welcome back, {user.name}!</h1>
          <p className="text-slate-400 text-sm mt-1">
            {user.team_name ? `Member of team ${user.team_name}` : 'Not assigned to any team yet'}
          </p>
        </div>
        <div className="flex items-center gap-3 bg-slate-900/60 px-4 py-2.5 rounded-xl border border-slate-800/40">
          <Activity className="h-5 w-5 text-indigo-400" />
          <div className="text-xs">
            <p className="text-slate-500 font-semibold uppercase tracking-wider">Role Access</p>
            <p className="text-indigo-300 font-medium">{user.role}</p>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {actionError && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
      {actionSuccess && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Grid: Clock Box & Performance Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Clock In / Out Console */}
        <div className="glass-panel p-6 rounded-2xl flex flex-col justify-between border border-slate-800">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
              <Clock className="h-5 w-5 text-indigo-400" />
              Attendance Control
            </h2>
            <span className={`h-2.5 w-2.5 rounded-full ${clockStatus.clockedIn ? 'bg-emerald-500 animate-ping' : 'bg-slate-600'}`} />
          </div>

          <div className="py-8 flex flex-col items-center justify-center">
            <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Active Session Timer</p>
            <p className="text-4xl font-mono font-bold text-white mt-3 tracking-wider bg-slate-900/40 px-6 py-2.5 rounded-2xl border border-slate-800/60 shadow-inner">
              {sessionTime}
            </p>
            <p className="text-xs text-slate-400 mt-3.5">
              {clockStatus.clockedIn 
                ? `Logged in at ${new Date(clockStatus.activeLog?.login_time).toLocaleTimeString()}`
                : 'You are currently off-duty'
              }
            </p>
          </div>

          <div className="mt-6 flex gap-3">
            {!clockStatus.clockedIn ? (
              <button
                onClick={() => handleClockAction('in')}
                className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-2 transition-all duration-300 shadow-lg shadow-emerald-600/20 hover:scale-[1.01]"
              >
                <Play className="h-4 w-4" />
                Clock In
              </button>
            ) : (
              <button
                onClick={() => handleClockAction('out')}
                className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold flex items-center justify-center gap-2 transition-all duration-300 shadow-lg shadow-rose-600/20 hover:scale-[1.01]"
              >
                <Square className="h-4 w-4 fill-white" />
                Clock Out
              </button>
            )}
          </div>
        </div>

        {/* Goal Rollups & Performance Stats */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex flex-col justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
                <Target className="h-5 w-5 text-indigo-400" />
                My Goal Performance
              </h2>
              <p className="text-xs text-slate-400 mt-1">Average progress of your individual goals</p>
            </div>
            
            <div className="my-6">
              <div className="flex justify-between items-baseline mb-2">
                <span className="text-3xl font-extrabold text-white">{averageIndividualProgress}%</span>
                <span className="text-xs text-slate-400">{completedIndividualGoals} / {totalIndividualGoals} Completed</span>
              </div>
              <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div 
                  className="bg-indigo-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${averageIndividualProgress}%` }}
                />
              </div>
            </div>

            <div className="bg-slate-900/40 p-3 rounded-xl border border-slate-800/40 text-xs text-slate-400">
              Update your individual task sliders below to record progress and complete goals.
            </div>
          </div>

          <div className="flex flex-col justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-400" />
                Team Goal Progress
              </h2>
              <p className="text-xs text-slate-400 mt-1">Read-only average progress of team goals</p>
            </div>

            <div className="my-6">
              <div className="flex justify-between items-baseline mb-2">
                <span className="text-3xl font-extrabold text-white">{averageTeamProgress}%</span>
                <span className="text-xs text-slate-400">{totalTeamGoals} Assigned Team Goals</span>
              </div>
              <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div 
                  className="bg-purple-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${averageTeamProgress}%` }}
                />
              </div>
            </div>

            {user.team_name ? (
              <div className="bg-slate-900/40 p-3.5 rounded-xl border border-slate-800/40 text-xs text-slate-400 flex items-center justify-between">
                <span>Team: <strong>{user.team_name}</strong></span>
                <span>Members: <strong>{teamMembers.length} / 6</strong></span>
              </div>
            ) : (
              <div className="bg-rose-950/20 p-3.5 rounded-xl border border-rose-900/30 text-xs text-rose-400">
                You are currently unaffiliated with any team. Ask the Owner to assign you.
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Grid: Goal Manager & Attendance History */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        
        {/* Goals Management */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-6">
          <h2 className="text-lg font-semibold text-slate-200 flex items-center gap-2 border-b border-slate-800/60 pb-3">
            <Target className="h-5 w-5 text-indigo-400" />
            Goals Manager
          </h2>

          {/* Individual Goals */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Individual Tasks</h3>
            {individualGoals.length === 0 ? (
              <p className="text-sm text-slate-500 italic py-4">No individual goals assigned to you yet.</p>
            ) : (
              <div className="space-y-3.5">
                {individualGoals.map((goal) => (
                  <div key={goal.id} className="glass-card p-4 rounded-xl space-y-3">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <h4 className="text-sm font-semibold text-slate-200">{goal.title}</h4>
                        <p className="text-xs text-slate-400 mt-1">{goal.description}</p>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${
                        goal.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                        goal.status === 'In Progress' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                        'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                      }`}>
                        {goal.status}
                      </span>
                    </div>

                    <div className="pt-2">
                      <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                        <span>Progress</span>
                        <span className="font-mono text-indigo-400 font-bold">{goal.completion_percentage}%</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={goal.completion_percentage}
                          onChange={(e) => {
                            // Instant UI update
                            const val = parseInt(e.target.value, 10);
                            setGoals(prev => prev.map(g => g.id === goal.id ? { ...g, completion_percentage: val } : g));
                          }}
                          onMouseUp={(e) => handleGoalProgressUpdate(goal.id, parseInt(e.target.value, 10))}
                          onTouchEnd={(e) => handleGoalProgressUpdate(goal.id, parseInt(e.target.value, 10))}
                          className="flex-1 accent-indigo-500 h-1.5 rounded-lg bg-slate-800 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex justify-between text-[10px] text-slate-500 border-t border-slate-800/40 pt-2">
                      <span>Start: {goal.start_date}</span>
                      <span className="text-rose-400/80">Deadline: {goal.deadline}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Team Goals */}
          <div className="space-y-4 pt-4 border-t border-slate-800/60">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Team Objectives (Read-Only)</h3>
            {teamGoals.length === 0 ? (
              <p className="text-sm text-slate-500 italic py-2">No team goals assigned to your squad yet.</p>
            ) : (
              <div className="space-y-3.5">
                {teamGoals.map((goal) => (
                  <div key={goal.id} className="glass-card p-4 rounded-xl space-y-3 border-l-2 border-l-purple-500">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <h4 className="text-sm font-semibold text-slate-200">{goal.title}</h4>
                        <p className="text-xs text-slate-400 mt-1">{goal.description}</p>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${
                        goal.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400' : 
                        goal.status === 'In Progress' ? 'bg-purple-500/10 text-purple-400' :
                        'bg-slate-500/10 text-slate-400'
                      }`}>
                        {goal.status}
                      </span>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                        <span>Completion Rate</span>
                        <span className="font-mono text-purple-400 font-bold">{goal.completion_percentage}%</span>
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div 
                          className="bg-purple-500 h-full rounded-full" 
                          style={{ width: `${goal.completion_percentage}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex justify-between text-[10px] text-slate-500 border-t border-slate-800/40 pt-2">
                      <span>Start: {goal.start_date}</span>
                      <span className="text-rose-400/80">Deadline: {goal.deadline}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Recent Attendance Log */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-200 flex items-center gap-2 border-b border-slate-800/60 pb-3">
              <Calendar className="h-5 w-5 text-indigo-400" />
              Attendance History
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-500 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-2">Date</th>
                    <th className="py-3 px-2">Clock In</th>
                    <th className="py-3 px-2">Clock Out</th>
                    <th className="py-3 px-2 text-right">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-slate-500 italic">
                        No attendance history found.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => {
                      const clockInTime = new Date(log.login_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                      const clockOutTime = log.logout_time 
                        ? new Date(log.logout_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '-';
                      
                      return (
                        <tr key={log.id} className="hover:bg-slate-900/30 transition-colors">
                          <td className="py-3.5 px-2 font-medium">{log.date}</td>
                          <td className="py-3.5 px-2 text-slate-400">{clockInTime}</td>
                          <td className="py-3.5 px-2 text-slate-400">{clockOutTime}</td>
                          <td className="py-3.5 px-2 text-right font-semibold font-mono text-indigo-400">
                            {log.total_hours ? log.total_hours.toFixed(2) : '-'} hrs
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
          
          <div className="mt-4 pt-4 border-t border-slate-800/40 text-center text-slate-500 text-[11px]">
            Showing your last 10 session logs. Check the Attendance tab for full logs.
          </div>
        </div>

      </div>

    </div>
  );
};

export default EmployeeDashboard;

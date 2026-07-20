import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Target, 
  Plus, 
  Trash2, 
  X, 
  User, 
  Users, 
  AlertCircle, 
  CheckCircle2, 
  Calendar,
  Layers
} from 'lucide-react';

const GoalsPage = () => {
  const { user, token, apiUrl } = useAuth();
  const [goals, setGoals] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'individual',
    team_id: '',
    user_id: '',
    start_date: '',
    deadline: ''
  });

  const [feedback, setFeedback] = useState({ error: '', success: '' });

  const isOwner = user.role === 'Owner';
  const isLead = user.role === 'Team Lead';

  const fetchGoalsData = useCallback(async () => {
    setLoading(true);
    try {
      const goalsRes = await fetch(`${apiUrl}/goals`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const goalsData = await goalsRes.json();
      setGoals(goalsRes.ok ? goalsData : []);

      if (isOwner) {
        // Fetch users and teams to populate create form selectors
        const usersRes = await fetch(`${apiUrl}/users`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const usersData = await usersRes.json();
        setEmployees(usersRes.ok ? usersData.filter(u => u.role !== 'Owner') : []);

        const teamsRes = await fetch(`${apiUrl}/teams`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const teamsData = await teamsRes.json();
        setTeams(teamsRes.ok ? teamsData : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, isOwner]);

  useEffect(() => {
    fetchGoalsData();
  }, [fetchGoalsData]);

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    setFeedback({ error: '', success: '' });

    if (!formData.title || !formData.start_date || !formData.deadline) {
      setFeedback({ error: 'Please fill in all required fields', success: '' });
      return;
    }

    if (formData.type === 'team' && !formData.team_id) {
      setFeedback({ error: 'Please select a team for the team goal', success: '' });
      return;
    }

    if (formData.type === 'individual' && !formData.user_id) {
      setFeedback({ error: 'Please select an employee for the individual goal', success: '' });
      return;
    }

    try {
      const payload = {
        title: formData.title,
        description: formData.description,
        type: formData.type,
        team_id: formData.type === 'team' ? parseInt(formData.team_id, 10) : null,
        user_id: formData.type === 'individual' ? parseInt(formData.user_id, 10) : null,
        start_date: formData.start_date,
        deadline: formData.deadline
      };

      const res = await fetch(`${apiUrl}/goals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok) {
        setFeedback({ success: `Goal "${data.title}" created successfully!`, error: '' });
        setShowCreateModal(false);
        setFormData({
          title: '',
          description: '',
          type: 'individual',
          team_id: '',
          user_id: '',
          start_date: '',
          deadline: ''
        });
        fetchGoalsData();
      } else {
        setFeedback({ error: data.error || 'Failed to create goal', success: '' });
      }
    } catch (err) {
      setFeedback({ error: 'Network error', success: '' });
    }
  };

  const handleUpdateProgress = async (goalId, newProgress) => {
    setFeedback({ error: '', success: '' });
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
      } else {
        setFeedback({ error: data.error || 'Failed to update progress', success: '' });
      }
    } catch (err) {
      setFeedback({ error: 'Network error', success: '' });
    }
  };

  const handleDeleteGoal = async (goalId) => {
    if (!confirm('Are you sure you want to delete this goal?')) return;
    setFeedback({ error: '', success: '' });

    try {
      const res = await fetch(`${apiUrl}/goals/${goalId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setFeedback({ success: 'Goal deleted successfully', error: '' });
        fetchGoalsData();
      } else {
        const data = await res.json();
        setFeedback({ error: data.error || 'Failed to delete goal', success: '' });
      }
    } catch (err) {
      setFeedback({ error: 'Network error', success: '' });
    }
  };

  // Group goals
  const teamGoals = goals.filter(g => g.type === 'team');
  const individualGoals = goals.filter(g => g.type === 'individual');

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-white">Goal Tracker</h1>
          <p className="text-slate-400 text-sm mt-1">Manage team-wide objectives and individual employee tasks</p>
        </div>
        
        {isOwner && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white text-sm font-semibold flex items-center gap-2 transition-all hover:scale-[1.01]"
          >
            <Plus className="h-4.5 w-4.5" />
            Assign Goal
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

      {/* Double Column Display */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading goals database...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Team Goals Column */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2 border-b border-slate-800/60 pb-2">
              <Users className="h-5 w-5 text-purple-400" />
              Team Objectives
            </h2>

            {teamGoals.length === 0 ? (
              <p className="text-sm text-slate-500 italic py-6">No team goals assigned currently.</p>
            ) : (
              <div className="space-y-4">
                {teamGoals.map(goal => {
                  const canEditThis = isOwner || (isLead && user.team_id === goal.team_id);
                  return (
                    <div key={goal.id} className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4 hover:border-slate-700/80 transition-all duration-300">
                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <h3 className="text-base font-bold text-slate-200">{goal.title}</h3>
                          <p className="text-xs text-slate-400 mt-1">{goal.description}</p>
                          <p className="text-[10px] text-purple-400 font-semibold uppercase tracking-wider mt-2.5">
                            Team: {goal.team_name || `ID: ${goal.team_id}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                            goal.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                            goal.status === 'In Progress' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                            'bg-slate-500/15 text-slate-400'
                          }`}>
                            {goal.status}
                          </span>
                          {isOwner && (
                            <button
                              onClick={() => handleDeleteGoal(goal.id)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-800/40">
                        <div className="flex justify-between text-xs text-slate-400">
                          <span>Team Goal Progress</span>
                          <span className="font-mono text-purple-400 font-bold">{goal.completion_percentage}%</span>
                        </div>
                        {canEditThis ? (
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={goal.completion_percentage}
                            onChange={(e) => {
                              // Local update
                              const val = parseInt(e.target.value, 10);
                              setGoals(prev => prev.map(g => g.id === goal.id ? { ...g, completion_percentage: val } : g));
                            }}
                            onMouseUp={(e) => handleUpdateProgress(goal.id, parseInt(e.target.value, 10))}
                            onTouchEnd={(e) => handleUpdateProgress(goal.id, parseInt(e.target.value, 10))}
                            className="w-full accent-purple-500 h-1.5 rounded-lg bg-slate-850 cursor-pointer"
                          />
                        ) : (
                          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                            <div className="bg-purple-500 h-full rounded-full" style={{ width: `${goal.completion_percentage}%` }} />
                          </div>
                        )}
                      </div>

                      <div className="flex justify-between text-[10px] text-slate-500 border-t border-slate-800/20 pt-2.5">
                        <span>Assigned: {goal.start_date}</span>
                        <span className="text-rose-400/80">Deadline: {goal.deadline}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Individual Goals Column */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2 border-b border-slate-800/60 pb-2">
              <User className="h-5 w-5 text-indigo-400" />
              Individual Goals
            </h2>

            {individualGoals.length === 0 ? (
              <p className="text-sm text-slate-500 italic py-6">No individual goals assigned currently.</p>
            ) : (
              <div className="space-y-4">
                {individualGoals.map(goal => {
                  const canEditThis = isOwner || 
                    (isLead && user.team_id === goal.team_id) || 
                    (user.id === goal.user_id);
                  return (
                    <div key={goal.id} className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4 hover:border-slate-700/80 transition-all duration-300">
                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <h3 className="text-base font-bold text-slate-200">{goal.title}</h3>
                          <p className="text-xs text-slate-400 mt-1">{goal.description}</p>
                          <p className="text-[10px] text-indigo-400 font-semibold uppercase tracking-wider mt-2.5">
                            Assigned to: {goal.user_name || `User ID: ${goal.user_id}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                            goal.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                            goal.status === 'In Progress' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                            'bg-slate-500/15 text-slate-400'
                          }`}>
                            {goal.status}
                          </span>
                          {isOwner && (
                            <button
                              onClick={() => handleDeleteGoal(goal.id)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-800/40">
                        <div className="flex justify-between text-xs text-slate-400">
                          <span>Task Progress</span>
                          <span className="font-mono text-indigo-400 font-bold">{goal.completion_percentage}%</span>
                        </div>
                        {canEditThis ? (
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={goal.completion_percentage}
                            onChange={(e) => {
                              // Local update
                              const val = parseInt(e.target.value, 10);
                              setGoals(prev => prev.map(g => g.id === goal.id ? { ...g, completion_percentage: val } : g));
                            }}
                            onMouseUp={(e) => handleUpdateProgress(goal.id, parseInt(e.target.value, 10))}
                            onTouchEnd={(e) => handleUpdateProgress(goal.id, parseInt(e.target.value, 10))}
                            className="w-full accent-indigo-500 h-1.5 rounded-lg bg-slate-850 cursor-pointer"
                          />
                        ) : (
                          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                            <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${goal.completion_percentage}%` }} />
                          </div>
                        )}
                      </div>

                      <div className="flex justify-between text-[10px] text-slate-500 border-t border-slate-800/20 pt-2.5">
                        <span>Assigned: {goal.start_date}</span>
                        <span className="text-rose-400/80">Deadline: {goal.deadline}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      )}

      {/* Modal: Create Goal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md glass-panel p-6 rounded-2xl border border-slate-800 space-y-4 max-h-[95vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Target className="h-5 w-5 text-indigo-400" />
                Assign New Objective
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateGoal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Goal Title
                </label>
                <input
                  type="text"
                  placeholder="e.g., Deliver phase 2 features"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-200"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Description
                </label>
                <textarea
                  placeholder="Write clear, key results or notes..."
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-200 min-h-20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Goal Assignment Level
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                    <input
                      type="radio"
                      name="goalType"
                      checked={formData.type === 'individual'}
                      onChange={() => setFormData(prev => ({ ...prev, type: 'individual', team_id: '' }))}
                      className="accent-indigo-500"
                    />
                    Individual Member
                  </label>
                  <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                    <input
                      type="radio"
                      name="goalType"
                      checked={formData.type === 'team'}
                      onChange={() => setFormData(prev => ({ ...prev, type: 'team', user_id: '' }))}
                      className="accent-indigo-500"
                    />
                    Entire Team
                  </label>
                </div>
              </div>

              {formData.type === 'team' ? (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Select Target Team
                  </label>
                  <select
                    value={formData.team_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, team_id: e.target.value }))}
                    className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-300"
                    required
                  >
                    <option value="">-- Choose a team --</option>
                    {teams.map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Select Target Employee
                  </label>
                  <select
                    value={formData.user_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, user_id: e.target.value }))}
                    className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-300"
                    required
                  >
                    <option value="">-- Choose an employee --</option>
                    {employees.map(e => (
                      <option key={e.id} value={e.id}>{e.name} ({e.team_name || 'No Team'})</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, start_date: e.target.value }))}
                    className="w-full p-2 rounded-lg glass-input text-xs text-slate-300 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Deadline Date
                  </label>
                  <input
                    type="date"
                    value={formData.deadline}
                    onChange={(e) => setFormData(prev => ({ ...prev, deadline: e.target.value }))}
                    className="w-full p-2 rounded-lg glass-input text-xs text-slate-300 font-mono"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-sm transition-all"
              >
                Create Objective
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default GoalsPage;

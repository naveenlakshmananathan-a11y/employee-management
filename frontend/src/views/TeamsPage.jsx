import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Users, 
  Plus, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  AlertCircle, 
  CheckCircle2,
  UserSquare2
} from 'lucide-react';

const TeamsPage = () => {
  const { user, token, apiUrl } = useAuth();
  const [teams, setTeams] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals / Editors state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [editingTeam, setEditingTeam] = useState(null); // team object being edited
  const [selectedMemberIds, setSelectedMemberIds] = useState([]); // temporary select array

  const [feedback, setFeedback] = useState({ error: '', success: '' });

  const isOwner = user.role === 'Owner';

  const fetchTeamsAndUsers = useCallback(async () => {
    setLoading(true);
    try {
      const teamsRes = await fetch(`${apiUrl}/teams`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const teamsData = await teamsRes.json();
      setTeams(teamsRes.ok ? teamsData : []);

      if (isOwner) {
        const usersRes = await fetch(`${apiUrl}/users`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const usersData = await usersRes.json();
        setAllUsers(usersRes.ok ? usersData : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, isOwner]);

  useEffect(() => {
    fetchTeamsAndUsers();
  }, [fetchTeamsAndUsers]);

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    setFeedback({ error: '', success: '' });

    if (!newTeamName.trim()) return;

    try {
      const res = await fetch(`${apiUrl}/teams`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name: newTeamName })
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ success: `Team "${data.name}" created successfully!`, error: '' });
        setNewTeamName('');
        setShowCreateModal(false);
        fetchTeamsAndUsers();
      } else {
        setFeedback({ error: data.error || 'Failed to create team', success: '' });
      }
    } catch (err) {
      setFeedback({ error: 'Network error occurred', success: '' });
    }
  };

  const handleDeleteTeam = async (teamId) => {
    if (!confirm('Are you sure you want to delete this team? All members will become unassigned.')) return;
    setFeedback({ error: '', success: '' });

    try {
      const res = await fetch(`${apiUrl}/teams/${teamId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ success: 'Team deleted successfully', error: '' });
        fetchTeamsAndUsers();
      } else {
        setFeedback({ error: data.error || 'Failed to delete team', success: '' });
      }
    } catch (err) {
      setFeedback({ error: 'Network error', success: '' });
    }
  };

  const startEditMembers = (team) => {
    setEditingTeam(team);
    // Find all users who have this team_id
    const currentMemberIds = team.members.map(m => m.id);
    setSelectedMemberIds(currentMemberIds);
  };

  const handleToggleMember = (userId) => {
    setSelectedMemberIds(prev => {
      if (prev.includes(userId)) {
        return prev.filter(id => id !== userId);
      } else {
        if (prev.length >= 6) {
          alert('A team cannot have more than 6 members. Please remove someone first.');
          return prev;
        }
        return [...prev, userId];
      }
    });
  };

  const handleSaveMembers = async () => {
    setFeedback({ error: '', success: '' });

    if (selectedMemberIds.length > 6) {
      setFeedback({ error: 'Cannot save: Limit is 6 members maximum', success: '' });
      return;
    }

    try {
      const res = await fetch(`${apiUrl}/teams/${editingTeam.id}/members`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ memberIds: selectedMemberIds })
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ success: 'Team members updated successfully', error: '' });
        setEditingTeam(null);
        fetchTeamsAndUsers();
      } else {
        setFeedback({ error: data.error || 'Failed to update members', success: '' });
      }
    } catch (err) {
      setFeedback({ error: 'Network error', success: '' });
    }
  };

  // Filter users who are either not in any team, or currently in the editing team
  const availableEmployees = allUsers.filter(u => {
    if (u.role === 'Owner') return false;
    return !u.team_id || (editingTeam && u.team_id === editingTeam.id);
  });

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-white">Teams Hub</h1>
          <p className="text-slate-400 text-sm mt-1">Structure your organization in pods of maximum 6 members</p>
        </div>
        
        {isOwner && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white text-sm font-semibold flex items-center gap-2 transition-all hover:scale-[1.01]"
          >
            <Plus className="h-4.5 w-4.5" />
            Create Team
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

      {/* Teams Grid */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading organization structure...</div>
      ) : teams.length === 0 ? (
        <div className="text-center py-16 glass-panel rounded-2xl border border-slate-800 text-slate-500">
          No teams created yet. {isOwner ? 'Click Create Team to start.' : ''}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teams.map((team) => (
            <div key={team.id} className="glass-panel p-5 rounded-2xl border border-slate-800 flex flex-col justify-between hover:border-slate-700/80 transition-all duration-300">
              
              {/* Team Top */}
              <div className="space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-base font-bold text-white">{team.name}</h3>
                    <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">
                      Pod Capacity
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 text-xs font-mono font-bold rounded-full ${
                    team.members.length === 6 ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                  }`}>
                    {team.members.length} / 6
                  </span>
                </div>

                {/* Team Members List */}
                <div className="space-y-2 pt-2 border-t border-slate-800/40">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Members</p>
                  {team.members.length === 0 ? (
                    <p className="text-xs text-slate-500 italic py-2">No members assigned to this squad.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {team.members.map((member) => (
                        <div key={member.id} className="flex justify-between items-center bg-slate-900/30 p-2 rounded-lg border border-slate-800/30">
                          <div>
                            <span className="text-xs font-medium text-slate-300 block">{member.name}</span>
                            <span className="text-[9px] text-slate-500 font-mono">{member.email}</span>
                          </div>
                          <span className={`text-[8px] font-semibold px-1.5 py-0.5 rounded-full ${
                            member.role === 'Team Lead' ? 'bg-amber-500/15 text-amber-400' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {member.role === 'Team Lead' ? 'Lead' : 'Member'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Owner Actions */}
              {isOwner && (
                <div className="mt-6 pt-4 border-t border-slate-800/40 flex justify-between gap-3">
                  <button
                    onClick={() => startEditMembers(team)}
                    className="flex-1 py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Manage Members
                  </button>
                  <button
                    onClick={() => handleDeleteTeam(team.id)}
                    className="py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 text-xs font-semibold flex items-center justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

            </div>
          ))}
        </div>
      )}

      {/* Modal: Create Team */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-sm glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-indigo-400" />
                Create New Pod
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Team Name
                </label>
                <input
                  type="text"
                  placeholder="e.g., Orion Squad"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  className="w-full p-2.5 rounded-lg glass-input text-sm text-slate-200"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-sm transition-all"
              >
                Create Team
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Manage Members */}
      {editingTeam && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="flex justify-between items-center border-b border-slate-800 pb-4 shrink-0">
              <div>
                <h3 className="text-base font-bold text-white">Assemble: {editingTeam.name}</h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 inline-block ${
                  selectedMemberIds.length === 6 ? 'bg-rose-500/10 text-rose-400' : 'bg-indigo-500/10 text-indigo-400'
                }`}>
                  Selected: {selectedMemberIds.length} / 6 Members
                </span>
              </div>
              <button onClick={() => setEditingTeam(null)} className="text-slate-400 hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* List of Available Employees */}
            <div className="flex-1 overflow-y-auto py-4 space-y-2.5 pr-1">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Available Employees (Unaffiliated or on this team)
              </p>

              {availableEmployees.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-6 text-center">
                  All employees have already been assigned to teams.
                </p>
              ) : (
                availableEmployees.map((employee) => {
                  const isChecked = selectedMemberIds.includes(employee.id);
                  return (
                    <div
                      key={employee.id}
                      onClick={() => handleToggleMember(employee.id)}
                      className={`p-3 rounded-xl border cursor-pointer flex justify-between items-center transition-all ${
                        isChecked 
                          ? 'bg-indigo-600/10 border-indigo-500/60' 
                          : 'bg-slate-900/40 border-slate-800/80 hover:border-slate-700/60'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${isChecked ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
                          <UserSquare2 className="h-4.5 w-4.5" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-200">{employee.name}</p>
                          <p className="text-[10px] text-slate-500">{employee.email} • {employee.role}</p>
                        </div>
                      </div>
                      
                      <div className={`h-5 w-5 rounded-full border flex items-center justify-center transition-all ${
                        isChecked 
                          ? 'bg-indigo-600 border-indigo-600 text-white' 
                          : 'border-slate-700 text-transparent'
                      }`}>
                        <Check className="h-3 w-3" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Buttons */}
            <div className="pt-4 border-t border-slate-800 shrink-0 flex gap-3">
              <button
                onClick={() => setEditingTeam(null)}
                className="flex-1 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold border border-slate-800 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveMembers}
                className="flex-1 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-all"
              >
                Save Roster
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default TeamsPage;

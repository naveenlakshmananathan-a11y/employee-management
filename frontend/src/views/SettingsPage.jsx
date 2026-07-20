import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Settings, 
  Clock, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';

const SettingsPage = () => {
  const { settings, updateSetting } = useAuth();
  const [inactivityHours, setInactivityHours] = useState(settings.auto_logout_hours || '8');
  
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSuccess('');
    setError('');

    const hours = parseFloat(inactivityHours);
    if (isNaN(hours) || hours <= 0 || hours > 24) {
      setError('Threshold must be a valid number between 0.1 and 24 hours.');
      return;
    }

    setSaving(true);
    try {
      await updateSetting('auto_logout_hours', String(hours));
      setSuccess('Settings updated successfully!');
    } catch (err) {
      setError(err.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      
      {/* Header */}
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl font-bold text-white">System Settings</h1>
        <p className="text-slate-400 text-sm mt-1">Configure company-wide policies and system parameters</p>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Form */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-6">
        <h2 className="text-base font-bold text-slate-200 flex items-center gap-2 border-b border-slate-850 pb-3">
          <Clock className="h-4.5 w-4.5 text-indigo-400" />
          Inactivity & Session Policies
        </h2>

        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-350">
              Auto-Logout Inactivity Threshold (Hours)
            </label>
            <p className="text-xs text-slate-500">
              When an employee exceeds this number of hours without mouse/keyboard movement, the system will automatically log them out and clock out their session. The database also reconciles offline logs using this limit.
            </p>
            
            <div className="flex items-center gap-3 max-w-xs pt-1">
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="24"
                value={inactivityHours}
                onChange={(e) => setInactivityHours(e.target.value)}
                className="w-24 p-2.5 rounded-lg glass-input text-sm text-slate-200 text-center font-mono font-bold"
                required
              />
              <span className="text-sm text-slate-400 font-medium">Hours</span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-850">
            <button
              type="submit"
              disabled={saving}
              className="py-2.5 px-6 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-lg text-sm transition-all"
            >
              {saving ? 'Saving Config...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </div>

    </div>
  );
};

export default SettingsPage;

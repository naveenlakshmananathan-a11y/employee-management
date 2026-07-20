import React, { createContext, useState, useEffect, useContext, useRef } from 'react';

const AuthContext = createContext(null);
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);
  const [clockStatus, setClockStatus] = useState({ clockedIn: false, activeLog: null });
  const [settings, setSettings] = useState({ auto_logout_hours: '8' });
  
  // Track inactivity
  const lastActiveRef = useRef(Date.now());
  const checkIntervalRef = useRef(null);

  // Initialize and check status
  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        try {
          const res = await fetch(`${API_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          const data = await res.json();
          if (res.ok && data.user) {
            setUser(data.user);
            await getClockStatus(token);
            await fetchSettings(token);
          } else {
            // Token expired or invalid
            logout();
          }
        } catch (err) {
          console.error('Auth initialization error:', err);
        }
      }
      setLoading(false);
    };

    initAuth();
  }, [token]);

  // Set up client-side inactivity tracking when user is logged in
  useEffect(() => {
    if (!user || user.role === 'Owner') {
      // Inactivity timeout doesn't apply or log out Owner (primarily for employees)
      // But let's apply to everyone except Owner for security
      if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
      return;
    }

    const resetInactivity = () => {
      lastActiveRef.current = Date.now();
    };

    // User activity listeners
    window.addEventListener('mousemove', resetInactivity);
    window.addEventListener('keydown', resetInactivity);
    window.addEventListener('click', resetInactivity);
    window.addEventListener('scroll', resetInactivity);

    // Periodic check (every 30 seconds)
    checkIntervalRef.current = setInterval(async () => {
      const hoursThreshold = parseFloat(settings.auto_logout_hours || '8');
      const msThreshold = hoursThreshold * 60 * 60 * 1000;
      const elapsed = Date.now() - lastActiveRef.current;

      if (elapsed > msThreshold) {
        console.log(`User inactive for ${hoursThreshold} hours. Auto logging out...`);
        
        // If clocked in, call clock out first to record attendance
        if (clockStatus.clockedIn) {
          try {
            await fetch(`${API_URL}/attendance/clock-out`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` }
            });
          } catch (e) {
            console.error('Failed to auto-clockout during inactivity:', e);
          }
        }
        
        logout();
        alert(`You have been logged out due to inactivity (${hoursThreshold} hours).`);
      }
    }, 30000); // 30 seconds check

    return () => {
      window.removeEventListener('mousemove', resetInactivity);
      window.removeEventListener('keydown', resetInactivity);
      window.removeEventListener('click', resetInactivity);
      window.removeEventListener('scroll', resetInactivity);
      if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
    };
  }, [user, settings, clockStatus, token]);

  const login = async (email, password) => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }
    localStorage.setItem('token', data.token);
    setToken(data.token);
    setUser(data.user);
    lastActiveRef.current = Date.now();
    await getClockStatus(data.token);
    await fetchSettings(data.token);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setClockStatus({ clockedIn: false, activeLog: null });
  };

  const getClockStatus = async (authToken = token) => {
    if (!authToken) return;
    try {
      const res = await fetch(`${API_URL}/attendance/status`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setClockStatus({
          clockedIn: data.clockedIn,
          activeLog: data.activeLog
        });
      }
    } catch (err) {
      console.error('Failed to fetch clock status:', err);
    }
  };

  const fetchSettings = async (authToken = token) => {
    if (!authToken) return;
    try {
      const res = await fetch(`${API_URL}/settings`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
      }
    } catch (err) {
      console.error('Failed to fetch settings:', err);
    }
  };

  const updateSetting = async (key, value) => {
    try {
      const res = await fetch(`${API_URL}/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ key, value })
      });
      const data = await res.json();
      if (res.ok) {
        setSettings(prev => ({ ...prev, [key]: String(value) }));
        return data;
      } else {
        throw new Error(data.error || 'Failed to update setting');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const clockIn = async () => {
    const res = await fetch(`${API_URL}/attendance/clock-in`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to clock in');
    }
    await getClockStatus();
    return data;
  };

  const clockOut = async () => {
    const res = await fetch(`${API_URL}/attendance/clock-out`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to clock out');
    }
    await getClockStatus();
    return data;
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      clockStatus,
      settings,
      login,
      logout,
      clockIn,
      clockOut,
      getClockStatus,
      updateSetting,
      apiUrl: API_URL
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

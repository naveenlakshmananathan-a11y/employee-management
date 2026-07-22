import React, { createContext, useState, useEffect, useContext, useRef } from 'react';

const AuthContext = createContext(null);
const API_URL = import.meta.env.VITE_API_URL || '/api';

// Helper for safe JSON fetching and error handling
const safeJsonFetch = async (url, options = {}) => {
  const res = await fetch(url, options);
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    if (!res.ok) {
      throw new Error(`Server Error (${res.status}): ${res.statusText || 'Unexpected server response'}`);
    }
    throw new Error('Invalid JSON response format from server');
  }
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);
  const [clockStatus, setClockStatus] = useState({ clockedIn: false, activeLog: null });
  const [settings, setSettings] = useState({ auto_logout_hours: '8', theme: 'dark' });
  const [theme, setTheme] = useState(localStorage.getItem('app_theme') || 'dark');
  
  // Track inactivity
  const lastActiveRef = useRef(Date.now());
  const checkIntervalRef = useRef(null);

  // Apply theme to DOM documentElement
  useEffect(() => {
    const applyThemeToDOM = (selectedTheme) => {
      let resolvedTheme = selectedTheme;
      if (selectedTheme === 'default') {
        const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        resolvedTheme = prefersDark ? 'dark' : 'light';
      }
      document.documentElement.setAttribute('data-theme', resolvedTheme);
    };

    applyThemeToDOM(theme);
  }, [theme]);

  // Initialize and check status
  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        try {
          const data = await safeJsonFetch(`${API_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (data.user) {
            setUser(data.user);
            await getClockStatus(token);
            await fetchSettings(token);
          } else {
            logout();
          }
        } catch (err) {
          console.error('Auth initialization error:', err);
          logout();
        }
      }
      setLoading(false);
    };

    initAuth();
  }, [token]);

  // Set up client-side inactivity tracking when user is logged in
  useEffect(() => {
    if (!user || user.role === 'Owner') {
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
    }, 30000);

    return () => {
      window.removeEventListener('mousemove', resetInactivity);
      window.removeEventListener('keydown', resetInactivity);
      window.removeEventListener('click', resetInactivity);
      window.removeEventListener('scroll', resetInactivity);
      if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
    };
  }, [user, settings, clockStatus, token]);

  const login = async (email, password) => {
    const data = await safeJsonFetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    localStorage.setItem('token', data.token);
    setToken(data.token);
    setUser(data.user);
    lastActiveRef.current = Date.now();
    await getClockStatus(data.token);
    await fetchSettings(data.token);
    return data.user;
  };

  const register = async (name, email, password, role) => {
    const data = await safeJsonFetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role })
    });
    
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
      const data = await safeJsonFetch(`${API_URL}/attendance/status`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      setClockStatus({
        clockedIn: data.clockedIn,
        activeLog: data.activeLog
      });
    } catch (err) {
      console.error('Failed to fetch clock status:', err);
    }
  };

  const changeTheme = async (newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('app_theme', newTheme);
    if (user && user.role === 'Owner') {
      try {
        await updateSetting('theme', newTheme);
      } catch (e) {
        console.error('Failed to update theme in settings:', e);
      }
    }
  };

  const fetchSettings = async (authToken = token) => {
    if (!authToken) return;
    try {
      const data = await safeJsonFetch(`${API_URL}/settings`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      setSettings(data);
      if (data.theme && !localStorage.getItem('app_theme')) {
        setTheme(data.theme);
      }
    } catch (err) {
      console.error('Failed to fetch settings:', err);
    }
  };

  const updateSetting = async (key, value) => {
    try {
      const data = await safeJsonFetch(`${API_URL}/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ key, value })
      });
      setSettings(prev => ({ ...prev, [key]: String(value) }));
      return data;
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const clockIn = async () => {
    const data = await safeJsonFetch(`${API_URL}/attendance/clock-in`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    await getClockStatus();
    return data;
  };

  const clockOut = async () => {
    const data = await safeJsonFetch(`${API_URL}/attendance/clock-out`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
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
      theme,
      changeTheme,
      login,
      register,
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

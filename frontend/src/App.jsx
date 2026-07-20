import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Sidebar from './components/Sidebar';
import Login from './views/Login';
import OwnerDashboard from './views/OwnerDashboard';
import EmployeeDashboard from './views/EmployeeDashboard';
import TeamsPage from './views/TeamsPage';
import Employees from './views/Employees';
import GoalsPage from './views/GoalsPage';
import Attendance from './views/Attendance';
import SettingsPage from './views/SettingsPage';

function DashboardRouter() {
  const { user } = useAuth();
  if (user.role === 'Owner') {
    return <OwnerDashboard />;
  } else {
    return <EmployeeDashboard />;
  }
}

function MainLayout() {
  const { user, loading } = useAuth();
  const [currentView, setCurrentView] = useState('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen w-screen bg-[#070b13] flex flex-col items-center justify-center text-slate-400 gap-4">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold tracking-wider uppercase">Loading Workspace...</p>
      </div>
    );
  }

  // Not logged in -> Show login form
  if (!user) {
    return <Login />;
  }

  // Logged in -> Show workspace
  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <DashboardRouter />;
      case 'teams':
        return <TeamsPage />;
      case 'employees':
        return <Employees />;
      case 'goals':
        return <GoalsPage />;
      case 'attendance':
        return <Attendance />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardRouter />;
    }
  };

  return (
    <div className="min-h-screen bg-[#070b13] text-slate-100 flex">
      {/* Sidebar Nav */}
      <Sidebar currentView={currentView} setCurrentView={setCurrentView} />

      {/* Main Content Area */}
      <main className="flex-1 pl-64 min-h-screen w-full relative">
        {/* Subtle top decoration */}
        <div className="absolute top-0 right-0 left-0 h-40 bg-gradient-to-b from-indigo-950/10 to-transparent pointer-events-none" />
        
        <div className="max-w-7xl mx-auto p-6 md:p-8 relative z-10">
          {renderView()}
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <MainLayout />
    </AuthProvider>
  );
}

export default App;

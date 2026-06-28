import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import Landing from './pages/Landing';
import Report from './pages/Report';
import MapView from './pages/MapView';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import Admin from './pages/Admin';
import Auth from './pages/Auth';
import Municipality from './pages/Municipality';
import RewardsInfo from './pages/RewardsInfo';
import './App.css';

const RequireAdmin = ({ children }) => {
  const { currentUser, userRole } = useAuth();
  
  if (!currentUser) return <Navigate to="/" />;
  // Temporarily disabled admin check for testing/demo purposes
  // if (userRole !== 'admin') {
  //   return <Navigate to="/" />;
  // }
  return children;
};

const RequireMunicipality = ({ children }) => {
  const { currentUser, userRole } = useAuth();
  
  if (!currentUser) return <Navigate to="/auth" />;
  if (userRole !== 'municipality') {
    return <Navigate to="/" />;
  }
  return children;
};

const RequireAuth = ({ children }) => {
  const { currentUser } = useAuth();
  if (!currentUser) return <Navigate to="/auth" />;
  return children;
};

const ExcludeSpecialRoles = ({ children }) => {
  const { userRole } = useAuth();
  if (userRole === 'admin') return <Navigate to="/admin" />;
  if (userRole === 'municipality') return <Navigate to="/municipality" />;
  return children;
};

const AppRoutes = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-50 transition-colors duration-200 flex flex-col pb-20 sm:pb-0">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        <Routes>
          <Route path="/" element={<ExcludeSpecialRoles><Landing /></ExcludeSpecialRoles>} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/report" element={<ExcludeSpecialRoles><Report /></ExcludeSpecialRoles>} />
          <Route path="/map" element={<MapView />} />
          <Route path="/dashboard" element={<RequireAuth><ExcludeSpecialRoles><Dashboard /></ExcludeSpecialRoles></RequireAuth>} />
          <Route path="/rewards-info" element={<RewardsInfo />} />
          <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="/admin" element={
            <RequireAdmin>
              <Admin />
            </RequireAdmin>
          } />
          <Route path="/municipality" element={
            <RequireMunicipality>
              <Municipality />
            </RequireMunicipality>
          } />
          <Route path="/municipality/:category" element={
            <RequireMunicipality>
              <Municipality />
            </RequireMunicipality>
          } />
        </Routes>
      </main>
    </div>
  );
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <AppRoutes />
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;

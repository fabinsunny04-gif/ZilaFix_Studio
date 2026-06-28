import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Camera, Map, BarChart2, User, LogOut, ShieldAlert, Moon, Sun, Briefcase } from 'lucide-react';

const Navbar = () => {
  const { currentUser, userData, userRole, login, logout } = useAuth();
  const { isDarkMode, toggleTheme } = useTheme();

  return (
    <>
    <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 text-slate-700 sticky top-0 z-50 transition-colors duration-200">
      {/* Mobile Top App Header */}
      <div className="sm:hidden flex items-center justify-between px-4 h-16 bg-white/95 backdrop-blur-xl border-b border-slate-200/50 shadow-sm transition-colors duration-200">
        <Link to="/" className="flex items-center gap-2">
          <div className="bg-brand-500 p-1.5 rounded-lg shadow-sm">
            <ShieldAlert className="h-5 w-5 text-white" />
          </div>
          <span className="font-extrabold text-xl tracking-tight text-slate-900">
            ZilaFix<span className="text-brand-600">.AI</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          {currentUser ? (
            <div className="flex items-center gap-3">
              <Link to="/profile" className="flex items-center">
                <img 
                  className="h-8 w-8 rounded-full object-cover border-2 border-brand-200 dark:border-brand-800 shadow-sm" 
                  src={currentUser.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(userData?.name || currentUser.displayName || 'User')}&background=random`} 
                  alt="Profile" 
                />
              </Link>
              <button onClick={logout} className="text-slate-400 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 p-1.5 rounded-full hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors">
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <Link to="/auth" className="bg-brand-600 text-white hover:bg-brand-700 px-4 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm">
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Desktop Navbar */}
      <div className="hidden sm:block max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex-shrink-0 flex items-center gap-2">
              <ShieldAlert className="h-8 w-8 text-brand-500" />
              <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">ZilaFix<span className="text-brand-600 dark:text-brand-400">.AI</span></span>
            </Link>
            <div className="hidden sm:ml-8 sm:flex sm:space-x-4">
              {userRole === 'municipality' && (
                <Link to="/municipality" className="text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-lg px-3 py-2 inline-flex items-center text-sm font-semibold transition-colors">
                  <Briefcase className="mr-2 h-4 w-4" /> Gov Portal
                </Link>
              )}
              {(userRole !== 'municipality' && userRole !== 'admin') && (
                <Link to="/report" className="text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-lg px-3 py-2 inline-flex items-center text-sm font-semibold transition-colors">
                  <Camera className="mr-2 h-4 w-4" /> Report
                </Link>
              )}
              {userRole !== 'admin' && (
                <Link to="/map" className="text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-lg px-3 py-2 inline-flex items-center text-sm font-semibold transition-colors">
                  <Map className="mr-2 h-4 w-4" /> Map
                </Link>
              )}
              {(userRole !== 'municipality' && userRole !== 'admin') && (
                <Link to="/dashboard" className="text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-lg px-3 py-2 inline-flex items-center text-sm font-semibold transition-colors">
                  <BarChart2 className="mr-2 h-4 w-4" /> Dashboard
                </Link>
              )}
              {userRole === 'admin' && (
                <Link to="/admin" className="text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-lg px-3 py-2 inline-flex items-center text-sm font-semibold transition-colors">
                  Admin
                </Link>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {currentUser ? (
              <div className="flex items-center gap-4 ml-2">
                {userRole === 'municipality' || userRole === 'admin' ? (
                  <div className="flex items-center gap-2 text-sm font-semibold bg-white dark:bg-slate-800 px-1.5 py-1.5 pr-4 rounded-full border border-slate-200 dark:border-slate-700 shadow-sm">
                    <img className="h-7 w-7 rounded-full object-cover border border-slate-100 dark:border-slate-600 shadow-sm" src={currentUser.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(userData?.name || currentUser.displayName || 'User')}&background=random`} alt="" />
                    <span className="hidden sm:block text-slate-700 dark:text-slate-200 truncate max-w-[120px]">{userData?.name || currentUser.displayName || currentUser.email?.split('@')[0]}</span>
                  </div>
                ) : (
                  <Link to="/profile" className="flex items-center gap-2 text-sm font-semibold hover:text-brand-600 dark:hover:text-brand-400 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-1.5 py-1.5 pr-4 rounded-full transition-all border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow">
                    <img className="h-7 w-7 rounded-full object-cover border border-slate-100 dark:border-slate-600 shadow-sm" src={currentUser.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(userData?.name || currentUser.displayName || 'User')}&background=random`} alt="" />
                    <span className="hidden sm:block text-slate-700 dark:text-slate-200 truncate max-w-[120px]">{userData?.name || currentUser.displayName || currentUser.email?.split('@')[0]}</span>
                  </Link>
                )}
                <button onClick={logout} className="text-slate-400 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 p-2 rounded-full transition-colors">
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <Link to="/auth" className="bg-brand-600 text-white hover:bg-brand-700 px-5 py-2 rounded-xl text-sm font-bold transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
      </nav>
      
      {/* Mobile nav fallback for simplicity */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-[100] border-t border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-lg pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.1)] dark:shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.5)] transition-colors duration-200">
         <div className="flex justify-around py-2 px-2 items-center">
            {userRole === 'municipality' && <Link to="/municipality" className="text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 p-2 flex flex-col items-center text-xs font-semibold rounded-xl hover:bg-brand-50 dark:hover:bg-slate-800/50 w-full transition-colors"><Briefcase className="h-5 w-5 mb-1" />Portal</Link>}
            {(userRole !== 'municipality' && userRole !== 'admin') && <Link to="/report" className="text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 p-2 flex flex-col items-center text-xs font-semibold rounded-xl hover:bg-brand-50 dark:hover:bg-slate-800/50 w-full transition-colors"><Camera className="h-5 w-5 mb-1" />Report</Link>}
            {userRole !== 'admin' && <Link to="/map" className="text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 p-2 flex flex-col items-center text-xs font-semibold rounded-xl hover:bg-brand-50 dark:hover:bg-slate-800/50 w-full transition-colors"><Map className="h-5 w-5 mb-1" />Map</Link>}
            {(userRole !== 'municipality' && userRole !== 'admin') && <Link to="/dashboard" className="text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 p-2 flex flex-col items-center text-xs font-semibold rounded-xl hover:bg-brand-50 dark:hover:bg-slate-800/50 w-full transition-colors"><BarChart2 className="h-5 w-5 mb-1" />Dash</Link>}
            {userRole === 'admin' && <Link to="/admin" className="text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 p-2 flex flex-col items-center text-xs font-semibold rounded-xl hover:bg-brand-50 dark:hover:bg-slate-800/50 w-full transition-colors"><Briefcase className="h-5 w-5 mb-1" />Admin</Link>}
            {(currentUser && userRole !== 'municipality' && userRole !== 'admin') && <Link to="/profile" className="text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 p-2 flex flex-col items-center text-xs font-semibold rounded-xl hover:bg-brand-50 dark:hover:bg-slate-800/50 w-full transition-colors"><User className="h-5 w-5 mb-1" />Profile</Link>}
         </div>
      </div>
    </>
  );
};

export default Navbar;

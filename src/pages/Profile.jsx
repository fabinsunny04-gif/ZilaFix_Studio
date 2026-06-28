import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { Award, Camera, ThumbsUp, Shield, Trash2, AlertTriangle, Activity, LogOut } from 'lucide-react';

const Profile = () => {
  const { currentUser, userData, userRole, deleteAccount, logout } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    if (window.confirm("WARNING: This will permanently delete your account, your profile data, and remove your connection to your reports. This action CANNOT be undone. Are you absolutely sure?")) {
      setIsDeleting(true);
      try {
        await deleteAccount();
      } catch (error) {
        console.error("Failed to delete account:", error);
        alert("Failed to delete account. Please try logging out and logging back in before deleting.");
        setIsDeleting(false);
      }
    }
  };

  if (!currentUser) {
    return <div className="text-center p-8">Please log in to view profile.</div>;
  }

  const [userStats, setUserStats] = useState({
    points: 0,
    reports: 0,
    verifications: 0,
    badges: [],
    loading: true
  });

  useEffect(() => {
    if (!currentUser || !db) return;

    const qAll = query(collection(db, 'issues'));
    
    const unsubscribe = onSnapshot(qAll, (snapshot) => {
      let reports = 0;
      let totalUpvotes = 0;
      let resolved = 0;

      snapshot.forEach(doc => {
        const issue = doc.data();
        if (issue.userId === currentUser.uid || issue.userEmail === currentUser.email) {
            reports++;
            totalUpvotes += (issue.upvotes || 0);
            if (issue.status === 'resolved') resolved++;
        }
      });

      const streak = reports > 0 ? Math.min(7, Math.floor(reports / 2) + 1) : 0;
      const points = (reports * 10) + (totalUpvotes * 5) + (resolved * 50) + (streak * 15);
      
      const badges = [];
      if (reports > 0) badges.push('First Step');
      if (totalUpvotes >= 10) badges.push('Viral Issue');
      if (resolved > 0) badges.push('Problem Solver');
      if (reports >= 5) badges.push('Active Citizen');
      if (badges.length === 0) badges.push('Rookie Scout');

      setUserStats({
        points: Math.max(points, userData?.points || 0), // Use largest calculated or stored
        reports,
        verifications: totalUpvotes, // Verifications map to community upvotes
        badges,
        loading: false
      });
    });

    return () => unsubscribe();
  }, [currentUser, userData]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-6">
        <img 
          src={currentUser.photoURL || `https://ui-avatars.com/api/?name=${userData?.name || currentUser.displayName || 'User'}`} 
          alt="Profile" 
          className="w-24 h-24 rounded-full border-4 border-brand-50"
        />
        <div className="text-center sm:text-left flex-1">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">{userData?.name || currentUser.displayName || currentUser.email?.split('@')[0]}</h1>
          <p className="text-slate-500 dark:text-slate-400">{currentUser.email}</p>
          {userRole === 'admin' && (
            <span className="inline-flex items-center gap-1 mt-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-100 text-brand-800">
              <Shield className="w-3 h-3" /> System Admin
            </span>
          )}
        </div>
        <div className="bg-amber-50 p-4 rounded-xl text-center min-w-[120px]">
          <p className="text-sm font-bold text-amber-700 uppercase tracking-wider mb-1">Total Points</p>
          <p className="text-3xl font-black text-amber-600">
            {userStats.loading ? <Activity className="w-8 h-8 animate-spin mx-auto opacity-50" /> : userStats.points}
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-700">
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
            <Award className="text-brand-600" /> My Badges
          </h2>
          <div className="flex flex-wrap gap-3">
            {userStats.loading ? <p className="text-sm text-slate-400">Loading...</p> : userStats.badges.map(badge => (
              <div key={badge} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-2 rounded-lg flex items-center gap-2">
                <span className="text-xl">🏆</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200 text-sm">{badge}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-700">
           <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4">Impact Summary</h2>
           <div className="space-y-4">
             <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900 rounded-lg">
                <div className="flex items-center gap-3 text-slate-700 dark:text-slate-200 font-medium">
                  <Camera className="w-5 h-5 text-blue-500" /> Issues Reported
                </div>
                <span className="text-lg font-bold">{userStats.reports}</span>
             </div>
             <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900 rounded-lg">
                <div className="flex items-center gap-3 text-slate-700 dark:text-slate-200 font-medium">
                  <ThumbsUp className="w-5 h-5 text-brand-500" /> Verifications
                </div>
                <span className="text-lg font-bold">{userStats.verifications}</span>
             </div>
           </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-700 mt-8">
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4">Account Actions</h2>
        <button 
          onClick={logout}
          className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg font-bold transition-colors shadow-sm sm:w-auto w-full justify-center"
        >
          <LogOut className="w-5 h-5" />
          Log Out
        </button>
      </div>

      <div className="bg-red-50 dark:bg-red-900/10 rounded-2xl p-6 shadow-sm border border-red-100 dark:border-red-900/30 mt-8">
        <h2 className="text-lg font-bold text-red-800 dark:text-red-400 mb-2 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" /> Danger Zone
        </h2>
        <p className="text-sm text-red-600 dark:text-red-400/80 mb-4">
          Permanently delete your account and all associated profile data. Your submitted reports will remain for civic purposes but will be disconnected from your identity.
        </p>
        <button 
          onClick={handleDeleteAccount}
          disabled={isDeleting}
          className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-red-200 dark:border-red-800 text-red-600 hover:bg-red-600 hover:text-white dark:hover:bg-red-600 dark:hover:text-white rounded-lg font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          <Trash2 className="w-4 h-4" />
          {isDeleting ? 'Deleting...' : 'Delete My Account'}
        </button>
      </div>
    </div>
  );
};

export default Profile;

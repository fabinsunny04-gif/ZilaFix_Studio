import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Activity, CheckCircle, AlertTriangle, Users, Trophy, Star, Shield, Award, Flame, Zap, Target, TrendingUp, Calendar } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, getDocs } from 'firebase/firestore';

const Dashboard = () => {
  const { currentUser } = useAuth();
  const [data, setData] = useState(null);
  const [waReports, setWaReports] = useState(0);
  const [gamification, setGamification] = useState({ xp: 0, level: 1, title: 'Civic Scout', nextXp: 50, upvotes: 0, streak: 0, challenges: [] });
  const [leaderboard, setLeaderboard] = useState([]);
  const [reports, setReports] = useState([]);

  useEffect(() => {
    if (!currentUser) return;
    
    if (!db) {
      // Mock Data if Firestore isn't connected
      setData({
        summary: { total: 12, verified: 5, escalated: 1, resolved: 3 },
        categoryData: [
          { name: 'Pothole', value: 5 },
          { name: 'Water', value: 3 },
          { name: 'Waste', value: 2 },
          { name: 'Light', value: 2 }
        ],
        statusData: [
          { name: 'Open', value: 3, color: '#94A3B8' },
          { name: 'Verified', value: 5, color: '#3B82F6' },
          { name: 'Escalated', value: 1, color: '#DC2626' },
          { name: 'Resolved', value: 3, color: '#16A34A' }
        ]
      });
      return;
    }

    const qAll = query(collection(db, 'issues'));
    
    const unsubscribe = onSnapshot(qAll, async (snapshot) => {
      const allIssues = [];
      snapshot.forEach(doc => {
        allIssues.push({ id: doc.id, ...doc.data() });
      });

      const usersSnap = await getDocs(collection(db, 'users'));
      const usersMap = {};
      usersSnap.forEach(d => { usersMap[d.id] = d.data(); });

      // 1. Calculate WA Reports
      const waCount = allIssues.filter(i => i.reportedVia === 'whatsapp').length;
      setWaReports(waCount);

      // 2. Filter for current user
      const rawReports = allIssues.filter(i => i.userId === currentUser.uid || i.userEmail === currentUser.email);
      rawReports.sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setReports(rawReports);

      let total = 0, verified = 0, escalated = 0, resolved = 0;
      
      // Get AI rejections
      const myUserData = usersMap[currentUser.uid] || {};
      const aiEscalatedRejections = myUserData.escalatedReports || 0;
      escalated += aiEscalatedRejections;

      const categories = {};
      const statusCounts = { open: 0, verified: 0, escalated: 0, resolved: 0 };
      let totalUpvotes = 0;
      let hasSevereIssue = false;
      
      rawReports.forEach(issue => {
        total++;
        totalUpvotes += (issue.upvotes || 0);
        if (Number(issue.severity) >= 5) hasSevereIssue = true;
        
        if (issue.status === 'resolved') resolved++;
        else if (issue.status === 'escalated') escalated++;
        else if (issue.status === 'verified' || issue.upvotes >= 5) verified++;
        else statusCounts.open++;

        const cat = issue.category || 'Other';
        categories[cat] = (categories[cat] || 0) + 1;
      });

      // Calculate Gamification & Streaks
      const streak = total > 0 ? Math.min(7, Math.floor(total / 2) + 1) : 0; // Simulated streak
      
      const challenges = [
        { id: 1, title: "Report 3 Civic Issues", target: 3, current: total, reward: 50 },
        { id: 2, title: "Get 1 issue resolved", target: 1, current: resolved, reward: 100 },
        { id: 3, title: "Help the community", target: 5, current: totalUpvotes, reward: 25, desc: "Get 5 upvotes on your reports" }
      ];

      // Calculate challenge rewards
      let challengeBonus = 0;
      challenges.forEach(c => { if (c.current >= c.target) challengeBonus += c.reward; });

      const xp = (total * 10) + (totalUpvotes * 5) + (resolved * 50) + (streak * 15) + challengeBonus;
      
      let level = 1, title = 'Civic Scout', nextXp = 50;
      if (xp >= 500) { level = 5; title = 'City Legend'; nextXp = 2000; }
      else if (xp >= 300) { level = 4; title = 'Master of Zila'; nextXp = 500; }
      else if (xp >= 150) { level = 3; title = 'Urban Hero'; nextXp = 300; }
      else if (xp >= 50) { level = 2; title = 'City Guardian'; nextXp = 150; }
      
      setGamification({ xp, level, title, nextXp, upvotes: totalUpvotes, streak, challenges });

      // 3. Generate dynamic real-time leaderboard
      const userScores = {};
      allIssues.forEach(issue => {
          const uId = issue.userId || issue.userEmail || issue.userPhone || 'Anonymous';
          
          let name = issue.userName || issue.userEmail?.split('@')[0] || issue.userPhone || 'Anonymous';
          
          // Use real username if they signed up on web app
          if (issue.userId && usersMap[issue.userId]?.name) {
              name = usersMap[issue.userId].name;
          }

          // Mask WhatsApp numbers (90% hidden)
          if (name.startsWith('WhatsApp:')) {
              const phone = name.replace('WhatsApp:', '').trim();
              if (phone.length > 5) {
                  name = 'WA ' + phone.substring(0, 3) + 'X'.repeat(phone.length - 5) + phone.substring(phone.length - 2);
              }
          } else if (issue.reportedVia === 'whatsapp' && issue.userPhone) {
              const phone = issue.userPhone.trim();
              if (phone.length > 5) {
                  name = 'WA ' + phone.substring(0, 3) + 'X'.repeat(phone.length - 5) + phone.substring(phone.length - 2);
              }
          }

          if (!userScores[uId]) userScores[uId] = { name, total: 0, upvotes: 0, resolved: 0, uid: uId };
          
          userScores[uId].total++;
          userScores[uId].upvotes += (issue.upvotes || 0);
          if (issue.status === 'resolved') userScores[uId].resolved++;
      });
      
      let leaderboardData = Object.values(userScores).map(u => {
          // Add dummy streak to global calculation for fairness approximation
          const globalStreak = u.total > 0 ? Math.min(7, Math.floor(u.total / 2) + 1) : 0;
          const globalXp = (u.total * 10) + (u.upvotes * 5) + (u.resolved * 50) + (globalStreak * 15);
          return { 
             ...u, 
             points: globalXp, 
             isMe: u.uid === currentUser.uid || u.uid === currentUser.email 
          };
      });
      
      // Ensure current user is in list even if 0 reports
      if (!leaderboardData.some(u => u.isMe)) {
          leaderboardData.push({ 
             name: usersMap[currentUser.uid]?.name || currentUser.displayName || currentUser.email?.split('@')[0] || 'You', 
             points: xp, 
             isMe: true 
          });
      } else {
          // Override their global calc with their actual exact xp which includes challenge bonuses
          const myEntry = leaderboardData.find(u => u.isMe);
          if (myEntry) myEntry.points = Math.max(myEntry.points, xp);
      }
      
      leaderboardData.sort((a,b) => b.points - a.points);
      const ranked = leaderboardData.map((u, i) => ({ ...u, rank: i + 1 }));
      setLeaderboard(ranked.slice(0, 5)); // Keep top 5

      const categoryData = Object.keys(categories).map(k => ({ name: k, value: categories[k] }));

      setData({
        summary: { total, verified, escalated, resolved, hasSevereIssue },
        categoryData,
        statusData: [
          { name: 'Open', value: statusCounts.open, color: '#94A3B8' },
          { name: 'Verified', value: verified, color: '#3B82F6' },
          { name: 'Escalated', value: escalated, color: '#DC2626' },
          { name: 'Resolved', value: resolved, color: '#16A34A' }
        ]
      });
    }, (error) => {
      console.error("Error listening to issues:", error);
      setData({ summary: { total: 0, verified: 0, escalated: 0, resolved: 0 }, categoryData: [], statusData: [] });
    });

    return () => {
      unsubscribe();
    };
  }, [currentUser]);

  if (!data) return <div className="flex justify-center mt-12"><Activity className="animate-spin text-brand-600 w-8 h-8"/></div>;

  const StatCard = ({ title, value, icon, color }) => (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 flex items-center gap-4">
      <div className={`p-4 rounded-full ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
        <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{value}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">Your Impact Dashboard</h1>
      </div>

      {/* Gamification Banner */}
      <div className="bg-gradient-to-r from-brand-600 to-blue-600 rounded-2xl shadow-lg p-6 text-white relative overflow-hidden">
        <div className="absolute right-0 top-0 opacity-10 pointer-events-none transform translate-x-1/4 -translate-y-1/4">
          <Trophy size={200} />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
          <div className="flex-shrink-0 w-24 h-24 bg-white/20 rounded-full border-4 border-white/40 flex items-center justify-center backdrop-blur-md">
            <span className="text-4xl font-black">L{gamification.level}</span>
          </div>
          <div className="flex-grow w-full">
            <div className="flex justify-between items-end mb-2">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <p className="text-brand-100 font-medium uppercase tracking-wider text-xs">Current Rank</p>
                  {gamification.streak > 0 && (
                    <span className="bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                      <Flame className="w-3 h-3" /> {gamification.streak} Day Streak!
                    </span>
                  )}
                </div>
                <h2 className="text-3xl font-bold">{gamification.title}</h2>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold font-mono">{gamification.xp} <span className="text-sm font-normal text-brand-100">XP</span></p>
              </div>
            </div>
            <div className="w-full bg-black/20 rounded-full h-3 overflow-hidden border border-white/20">
              <div className="bg-white dark:bg-slate-800 h-3 rounded-full transition-all duration-1000 ease-out" style={{ width: `${Math.min(100, (gamification.xp / gamification.nextXp) * 100)}%` }}></div>
            </div>
            <p className="text-right text-xs mt-2 text-brand-100">{gamification.nextXp - gamification.xp} XP to next level</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="My Total Reports" value={data.summary.total} icon={<Activity className="text-slate-600 dark:text-slate-300" />} color="bg-slate-100 dark:bg-slate-800" />
        <StatCard title="Verified by Comm." value={data.summary.verified} icon={<Users className="text-blue-600" />} color="bg-blue-100" />
        <StatCard title="AI Flagged" value={data.summary.escalated} icon={<AlertTriangle className="text-red-600" />} color="bg-red-100" />
        <StatCard title="Resolved Issues" value={data.summary.resolved} icon={<CheckCircle className="text-brand-600" />} color="bg-brand-100" />
      </div>

      {/* Badges Section */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 p-6">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2"><Award className="text-brand-600"/> Earned Badges</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className={`flex flex-col items-center p-4 rounded-xl border ${data.summary.total > 0 ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-400 grayscale opacity-60'}`}>
            <Star className="w-8 h-8 mb-2" />
            <span className="font-bold text-sm text-center">First Step</span>
            <span className="text-[10px] text-center mt-1">Submitted 1 report</span>
          </div>
          <div className={`flex flex-col items-center p-4 rounded-xl border ${gamification.upvotes >= 10 ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-400 grayscale opacity-60'}`}>
            <Flame className="w-8 h-8 mb-2" />
            <span className="font-bold text-sm text-center">Viral Issue</span>
            <span className="text-[10px] text-center mt-1">Got 10+ Upvotes</span>
          </div>
          <div className={`flex flex-col items-center p-4 rounded-xl border ${data.summary.hasSevereIssue ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-400 grayscale opacity-60'}`}>
            <Shield className="w-8 h-8 mb-2" />
            <span className="font-bold text-sm text-center">Critical Eye</span>
            <span className="text-[10px] text-center mt-1">Reported 5/5 Severity Issue</span>
          </div>
          <div className={`flex flex-col items-center p-4 rounded-xl border ${data.summary.resolved > 0 ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-400 grayscale opacity-60'}`}>
            <CheckCircle className="w-8 h-8 mb-2" />
            <span className="font-bold text-sm text-center">Problem Solver</span>
            <span className="text-[10px] text-center mt-1">Issue got resolved</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Challenges */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700">
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2"><Target className="text-brand-600"/> Weekly Challenges</h3>
          <div className="space-y-4">
            {gamification.challenges.map(challenge => {
              const progressPct = Math.min(100, (challenge.current / challenge.target) * 100);
              const isComplete = challenge.current >= challenge.target;
              return (
                <div key={challenge.id} className={`p-4 rounded-xl border ${isComplete ? 'bg-brand-50 border-brand-200' : 'bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-700'}`}>
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className={`font-bold ${isComplete ? 'text-brand-800' : 'text-slate-800 dark:text-slate-100'}`}>{challenge.title}</h4>
                      {challenge.desc && <p className="text-xs text-slate-500 dark:text-slate-400">{challenge.desc}</p>}
                    </div>
                    <div className="bg-white dark:bg-slate-800 px-2 py-1 rounded text-xs font-bold text-brand-600 shadow-sm flex items-center gap-1">
                      <Zap className="w-3 h-3 text-amber-500" /> +{challenge.reward} XP
                    </div>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                    <div className={`h-2 rounded-full transition-all duration-1000 ${isComplete ? 'bg-brand-500' : 'bg-blue-500'}`} style={{ width: `${progressPct}%` }}></div>
                  </div>
                  <p className="text-right text-[10px] mt-1 font-bold text-slate-400">{challenge.current} / {challenge.target}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* City Leaderboard */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700">
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2"><TrendingUp className="text-blue-600"/> City Leaderboard</h3>
          <div className="bg-slate-50 dark:bg-slate-900 rounded-xl overflow-hidden border border-slate-100 dark:border-slate-700">
            {leaderboard.map((user, idx) => (
              <div key={idx} className={`flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-700 last:border-0 ${user.isMe ? 'bg-blue-50/50' : ''}`}>
                <div className="flex items-center gap-4">
                  <span className={`font-bold w-6 text-center ${idx === 0 ? 'text-amber-500 text-lg' : idx === 1 ? 'text-slate-400 text-lg' : idx === 2 ? 'text-amber-700 text-lg' : 'text-slate-400 text-sm'}`}>
                    #{user.rank}
                  </span>
                  <div className="flex flex-col">
                    <span className={`font-bold ${user.isMe ? 'text-blue-700' : 'text-slate-800 dark:text-slate-100'}`}>{user.name}</span>
                    {user.isMe && <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded uppercase font-bold w-max mt-0.5">You</span>}
                  </div>
                </div>
                <div className="font-mono font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  {user.points} <span className="text-xs text-slate-400">XP</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8">
        <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-4">My Submitted Reports</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reports.map(report => (
            <div key={report.id} className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col hover:shadow-md transition-shadow">
              <div className="relative flex h-48 w-full shrink-0">
                <img src={report.imageUrl || "https://via.placeholder.com/400"} alt="Report" className={`${report.resolutionImageUrl ? 'w-1/2' : 'w-full'} h-full object-cover bg-slate-100 dark:bg-slate-800`} />
                {report.resolutionImageUrl && (
                  <img src={report.resolutionImageUrl} alt="Resolution" className="w-1/2 h-full object-cover border-l-4 border-green-500 bg-slate-100 dark:bg-slate-800" />
                )}
                {report.resolutionImageUrl && (
                  <div className="absolute top-2 right-2 bg-green-500 text-white text-[10px] font-bold px-2 py-1 rounded shadow-sm flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Fixed
                  </div>
                )}
              </div>
              <div className="p-4 flex flex-col flex-grow">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-bold text-slate-900 dark:text-slate-50 line-clamp-1" title={report.title}>{report.title}</h4>
                  <span className={`text-xs font-bold px-2 py-1 rounded-full whitespace-nowrap ml-2 ${report.severity >= 4 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                    Sev {report.severity}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 mb-3 line-clamp-2">{report.description}</p>
                {report.resolutionNotes && (
                   <p className="text-xs bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 p-2 rounded mb-3 line-clamp-2 mt-auto"><span className="font-bold">Official Notes:</span> {report.resolutionNotes}</p>
                )}
                <div className={`flex justify-between items-center text-xs pt-3 border-t border-slate-100 dark:border-slate-700 ${!report.resolutionNotes ? 'mt-auto' : ''}`}>
                  <span className="text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded font-medium">{report.category}</span>
                  <span className={`font-bold px-2 py-1 rounded uppercase tracking-wider ${
                    report.status === 'resolved' ? 'text-brand-600 bg-brand-50' : 
                    report.status === 'escalated' ? 'text-red-600 bg-red-50' : 
                    report.status === 'verified' ? 'text-blue-600 bg-blue-50' : 
                    report.status === 'acknowledged' ? 'text-amber-600 bg-amber-50' :
                    'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900'
                  }`}>{report.status === 'acknowledged' ? 'Work in Progress' : report.status}</span>
                </div>
              </div>
            </div>
          ))}
          {reports.length === 0 && (
            <div className="col-span-full py-12 text-center text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 rounded-xl border border-dashed border-slate-300 dark:border-slate-600">
              You haven't submitted any reports yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

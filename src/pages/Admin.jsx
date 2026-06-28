import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { Search, Filter, AlertCircle, CheckCircle, Clock, Trash2 } from 'lucide-react';

import { db } from '../firebase';
import { collection, query, onSnapshot, orderBy, deleteDoc, doc, getDocs } from 'firebase/firestore';

const Admin = () => {
  const { currentUser } = useAuth();
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const filteredIssues = useMemo(() => {
    return issues.filter(issue => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = 
        issue.id.toLowerCase().includes(q) ||
        (issue.title && issue.title.toLowerCase().includes(q)) ||
        (issue.userName && issue.userName.toLowerCase().includes(q)) ||
        (issue.category && issue.category.toLowerCase().includes(q));

      const matchesFilter = filterStatus === 'all' || issue.status === filterStatus;

      return matchesSearch && matchesFilter;
    });
  }, [issues, searchQuery, filterStatus]);

  const [deletingId, setDeletingId] = useState(null);

  const handleDelete = async (issueId) => {
    if (deletingId !== issueId) {
      setDeletingId(issueId);
      return;
    }
    
    try {
      setDeletingId(null);
      // Optimistic update
      setIssues(prev => prev.filter(issue => issue.id !== issueId));
      const res = await fetch(`/api/admin/issue/${issueId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const errorData = await res.text();
        throw new Error(`Server delete failed: ${res.status} ${res.statusText} - ${errorData}`);
      }
    } catch (error) {
      console.error("Error deleting issue:", error);
      // Re-fetch to fix state if it failed
      window.location.reload();
    }
  };

  useEffect(() => {
    if (!db) return;

    // Listen to all issues in real-time
    const q = query(collection(db, 'issues'), orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const rawIssues = [];
      snapshot.forEach(doc => {
        rawIssues.push({ id: doc.id, ...doc.data() });
      });

      const usersSnap = await getDocs(collection(db, 'users'));
      const usersMap = {};
      usersSnap.forEach(d => { usersMap[d.id] = d.data(); });

      const enrichedIssues = rawIssues.map(issue => {
          if (issue.reportedVia !== 'whatsapp' && issue.userId && usersMap[issue.userId]?.name) {
              return { ...issue, displayUserName: usersMap[issue.userId].name };
          }
          return { ...issue, displayUserName: issue.userName || (issue.userEmail ? issue.userEmail.split('@')[0] : 'Anonymous User') };
      });

      setIssues(enrichedIssues);
      setLoading(false);
    }, (error) => {
      console.error("Admin real-time sync failed:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-3">
            Admin Console <span className="text-xs font-bold bg-brand-100 text-brand-700 px-2 py-1 rounded-full align-middle">PRO</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Manage issues, users, and AI agent logs.</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex gap-4 bg-slate-50 dark:bg-slate-900">
           <div className="flex-1 relative">
             <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
             <input 
               type="text" 
               placeholder="Search by ID, title, category, or reporter..." 
               value={searchQuery}
               onChange={(e) => setSearchQuery(e.target.value)}
               className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none" 
             />
           </div>
           <div className="relative">
             <Filter className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
             <select 
               value={filterStatus}
               onChange={(e) => setFilterStatus(e.target.value)}
               className="pl-9 pr-8 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:bg-slate-900 font-medium outline-none focus:ring-2 focus:ring-brand-500 appearance-none cursor-pointer"
             >
               <option value="all">All Status</option>
               <option value="pending">Pending</option>
               <option value="verified">Verified</option>
               <option value="escalated">Escalated</option>
               <option value="resolved">Resolved</option>
             </select>
           </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="p-4 w-16">Image</th>
                <th className="p-4">Issue Details</th>
                <th className="p-4">Location</th>
                <th className="p-4">Reporter / Source</th>
                <th className="p-4">Status / AI</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && <tr><td colSpan="6" className="text-center p-8 text-slate-500 dark:text-slate-400">Syncing live database...</td></tr>}
              {!loading && filteredIssues.length === 0 && <tr><td colSpan="6" className="text-center p-8 text-slate-500 dark:text-slate-400">No issues found matching your criteria.</td></tr>}
              {!loading && filteredIssues.map(issue => (
                <tr key={issue.id} className="hover:bg-slate-50 dark:bg-slate-900 transition-colors">
                  <td className="p-4">
                    <img src={issue.imageUrl || "https://via.placeholder.com/100"} alt="Report" className="w-16 h-16 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm" />
                  </td>
                  <td className="p-4">
                    <p className="font-bold text-slate-900 dark:text-slate-50">{issue.title}</p>
                    <div className="flex gap-2 mt-1">
                      <span className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">{issue.category}</span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${issue.severity >= 4 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>Sev {issue.severity}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <p className="font-mono text-xs">
                      {(issue.location?.latitude || issue.location?.lat)?.toFixed(4) || 'N/A'}, 
                      {(issue.location?.longitude || issue.location?.lng)?.toFixed(4) || 'N/A'}
                    </p>
                    <a href={`https://maps.google.com/?q=${issue.location?.latitude || issue.location?.lat},${issue.location?.longitude || issue.location?.lng}`} target="_blank" className="text-blue-600 hover:underline text-xs">Open Map</a>
                  </td>
                  <td className="p-4">
                    {issue.reportedVia === 'whatsapp' ? (
                      <>
                        <p className="font-medium text-slate-900 dark:text-slate-50">{issue.userName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{issue.userPhone}</p>
                      </>
                    ) : (
                      <>
                        <p className="font-medium text-slate-900 dark:text-slate-50">
                          {issue.displayUserName}
                        </p>
                        {issue.userEmail && <p className="text-xs text-slate-500 dark:text-slate-400">{issue.userEmail}</p>}
                      </>
                    )}
                    <span className={`mt-1 inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${issue.reportedVia === 'whatsapp' ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-blue-100 text-blue-700 border border-blue-200'}`}>
                      {issue.reportedVia === 'whatsapp' ? '📱 WhatsApp' : '🌐 Web'}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col gap-1 items-start">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${
                        issue.status === 'escalated' ? 'bg-red-100 text-red-700 flex items-center gap-1' :
                        issue.status === 'verified' ? 'bg-blue-100 text-blue-700 flex items-center gap-1' :
                        'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}>
                        {issue.status === 'escalated' && <AlertCircle className="w-3 h-3" />}
                        {issue.status.toUpperCase()}
                      </span>
                      <span className="text-xs text-slate-400">{issue.upvotes} Upvotes</span>
                    </div>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    <button 
                      type="button" 
                      onClick={() => handleDelete(issue.id)} 
                      className={`px-3 py-1 font-semibold rounded text-xs transition-colors border inline-flex items-center gap-1 ${
                        deletingId === issue.id 
                          ? 'bg-red-600 hover:bg-red-700 text-white border-red-700'
                          : 'bg-red-50 hover:bg-red-100 text-red-600 border-red-200'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" /> 
                      {deletingId === issue.id ? 'Confirm' : 'Delete'}
                    </button>
                    {deletingId === issue.id && (
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="px-3 py-1 font-semibold rounded text-xs transition-colors border bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 inline-flex items-center"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Admin;

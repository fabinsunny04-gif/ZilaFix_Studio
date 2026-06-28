import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, onSnapshot, doc, updateDoc, orderBy } from 'firebase/firestore';
import { Camera, CheckCircle, Clock, AlertTriangle, Image as ImageIcon, MapPin, Loader2, Search, ArrowLeft, Layers, AlertOctagon, Trash2, Building2, Lightbulb, Droplet, HelpCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useParams, useNavigate } from 'react-router-dom';

// Haversine distance in km
const getDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 9999;
  const R = 6371; 
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
};

const Municipality = () => {
  const { category } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [viewingIssue, setViewingIssue] = useState(null);
  const [fullScreenImage, setFullScreenImage] = useState(null);
  const [userLoc, setUserLoc] = useState(null);
  const [radius, setRadius] = useState(9999); // Default everywhere
  
  // Resolution State
  const [resolutionImage, setResolutionImage] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [isResolving, setIsResolving] = useState(false);

  useEffect(() => {
    if (!db) return;
    // Real-time listener for issues
    const q = query(collection(db, 'issues'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const issuesData = [];
      snapshot.forEach(doc => {
        issuesData.push({ id: doc.id, ...doc.data() });
      });
      setIssues(issuesData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Get User Location
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => {
          console.warn("Location error:", err);
          setUserLoc({ lat: 9.9312, lng: 76.2673 }); // Fallback
        }
      );
    } else {
      setUserLoc({ lat: 9.9312, lng: 76.2673 });
    }
  }, []);

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setResolutionImage(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleAcknowledge = async (issueId) => {
    try {
      const ref = doc(db, 'issues', issueId);
      await updateDoc(ref, {
        status: 'acknowledged',
        acknowledgedAt: new Date(),
        acknowledgedBy: currentUser?.uid || 'municipality_official'
      });
      alert("Issue acknowledged successfully.");
    } catch (error) {
      console.error("Error acknowledging issue:", error);
      alert("Failed to acknowledge issue.");
    }
  };

  const handleResolve = async (e) => {
    e.preventDefault();
    if (!selectedIssue) return;
    if (!resolutionImage) {
      return alert("A resolution photo is required to mark this issue as resolved.");
    }

    setIsResolving(true);
    try {
      const ref = doc(db, 'issues', selectedIssue.id);
      await updateDoc(ref, {
        status: 'resolved',
        resolutionImageUrl: resolutionImage,
        resolutionNotes: resolutionNotes,
        resolvedAt: new Date(),
        resolvedBy: currentUser?.uid || 'municipality_official'
      });
      
      alert("Issue marked as resolved successfully!");
      setSelectedIssue(null);
      setResolutionImage(null);
      setResolutionNotes("");
    } catch (error) {
      console.error("Error resolving issue:", error);
      alert("Failed to resolve issue. Please try again.");
    } finally {
      setIsResolving(false);
    }
  };

  const filteredIssues = issues.filter(issue => {
    if (userLoc && issue.location && radius !== 9999) {
      const issueLat = issue.location.latitude || issue.location.lat;
      const issueLng = issue.location.longitude || issue.location.lng;
      const dist = getDistance(userLoc.lat, userLoc.lng, issueLat, issueLng);
      issue.distance = dist;
      if (dist > radius) return false;
    }

    if (filterStatus !== "all" && issue.status !== filterStatus) {
      // Treat open as including anything not resolved/acknowledged if we want, but let's strictly match
      if (filterStatus === "open" && (issue.status === "resolved" || issue.status === "acknowledged")) return false;
      if (filterStatus !== "open" && issue.status !== filterStatus) return false;
    }
    
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        issue.title?.toLowerCase().includes(q) ||
        issue.address?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const displayIssues = [...(category ? filteredIssues.filter(issue => issue.category?.toLowerCase() === category.toLowerCase()) : filteredIssues)].sort((a, b) => {
    // Sort 5/5 severity to the top if not resolved/acknowledged
    const aUrgent = Number(a.severity) >= 5 && (a.status === 'open' || a.status === 'verified' || a.status === 'escalated' || !a.status);
    const bUrgent = Number(b.severity) >= 5 && (b.status === 'open' || b.status === 'verified' || b.status === 'escalated' || !b.status);
    if (aUrgent && !bUrgent) return -1;
    if (!aUrgent && bUrgent) return 1;
    return 0;
  });

  const urgentIssuesCount = displayIssues.filter(i => Number(i.severity) >= 5 && (i.status === 'open' || i.status === 'verified' || i.status === 'escalated' || !i.status)).length;

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[60vh]">
        <Loader2 className="w-10 h-10 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="text-brand-600 w-6 h-6" />
            Municipality Operations Portal
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Review community issues, acknowledge reports, and submit resolution proofs.
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select 
            value={radius} 
            onChange={(e) => setRadius(Number(e.target.value))}
            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 p-2 outline-none"
          >
            <option value={5}>Within 5 km</option>
            <option value={10}>Within 10 km</option>
            <option value={25}>Within 25 km</option>
            <option value={50}>Within 50 km</option>
            <option value={9999}>Everywhere</option>
          </select>

          {category && (
            <>
              <div className="relative flex-grow md:flex-grow-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search reports..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-4 py-2 w-full md:w-64 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none dark:text-white"
                />
              </div>
              <select 
                value={filterStatus} 
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 p-2 outline-none"
              >
                <option value="all">All Issues</option>
                <option value="open">Open</option>
                <option value="verified">Verified</option>
                <option value="escalated">Escalated</option>
                <option value="acknowledged">Acknowledged</option>
                <option value="resolved">Resolved</option>
              </select>
            </>
          )}
        </div>
      </div>

      {!category ? (
        <>
          {filteredIssues.filter(i => Number(i.severity) >= 5 && (i.status === 'open' || i.status === 'verified' || i.status === 'escalated' || !i.status)).length > 0 && (() => {
            const globalUrgent = filteredIssues.filter(i => Number(i.severity) >= 5 && (i.status === 'open' || i.status === 'verified' || i.status === 'escalated' || !i.status));
            return (
              <div className="bg-red-50 dark:bg-red-900/30 border-l-4 border-red-500 p-4 rounded-r-xl shadow-sm mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in slide-in-from-top-2">
                <div className="flex items-center gap-3">
                  <div className="bg-red-100 dark:bg-red-500/20 p-2 rounded-full flex-shrink-0">
                    <AlertOctagon className="w-6 h-6 text-red-600 dark:text-red-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-red-800 dark:text-red-300">Urgent Issues Detected</h3>
                    <p className="text-sm text-red-700 dark:text-red-400">There are {globalUrgent.length} critical (5/5 Severity) unresolved issues in your jurisdiction.</p>
                  </div>
                </div>
                <button 
                  onClick={() => navigate(`/municipality/${(globalUrgent[0].category || 'other').toLowerCase()}`)}
                  className="whitespace-nowrap px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition-colors text-sm shadow-sm flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4" /> Review Now
                </button>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
            {['Pothole', 'Waste', 'Infrastructure', 'Light', 'Water', 'Other'].map(cat => {
              const count = filteredIssues.filter(i => i.category?.toLowerCase() === cat.toLowerCase() && i.status !== 'resolved').length;
              const hasUrgent = filteredIssues.some(i => i.category?.toLowerCase() === cat.toLowerCase() && Number(i.severity) >= 5 && (i.status === 'open' || i.status === 'verified' || i.status === 'escalated' || !i.status));
              
              let CategoryIcon = Layers;
              if (cat === 'Pothole') CategoryIcon = AlertOctagon;
            if (cat === 'Waste') CategoryIcon = Trash2;
            if (cat === 'Infrastructure') CategoryIcon = Building2;
            if (cat === 'Light') CategoryIcon = Lightbulb;
            if (cat === 'Water') CategoryIcon = Droplet;
            if (cat === 'Other') CategoryIcon = HelpCircle;

            return (
              <div 
                key={cat}
                onClick={() => navigate(`/municipality/${cat.toLowerCase()}`)}
                className={`bg-white dark:bg-slate-800 rounded-xl shadow-sm border ${hasUrgent ? 'border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.15)] ring-1 ring-red-500' : 'border-slate-200 dark:border-slate-700 hover:border-brand-300 dark:hover:border-brand-700'} p-6 cursor-pointer hover:shadow-md transition-all flex flex-col items-center text-center group relative`}
              >
                {hasUrgent && (
                  <div className="absolute top-0 right-0 bg-red-500 text-white text-[10px] font-bold px-3 py-1 rounded-bl-lg rounded-tr-xl flex items-center gap-1 shadow-sm">
                    <AlertTriangle className="w-3 h-3" /> URGENT
                  </div>
                )}
                <div className={`w-16 h-16 ${hasUrgent ? 'bg-red-50 dark:bg-red-900/30 text-red-600' : 'bg-brand-50 dark:bg-slate-900 text-brand-600'} rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <CategoryIcon className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">{cat === 'Light' ? 'Streetlight' : cat}</h3>
                <p className={`text-sm font-semibold px-3 py-1 rounded-full ${hasUrgent ? 'bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300' : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'}`}>
                  {count} Active Issues
                </p>
              </div>
            );
          })}
          </div>
        </>
      ) : (
        <div className="mt-6">
          <button 
            onClick={() => navigate('/municipality')}
            className="mb-4 text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Categories
          </button>
          <div className="flex items-center gap-2 mb-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white capitalize">{category === 'light' ? 'Streetlight' : category} Issues</h2>
            <span className="bg-brand-100 text-brand-700 text-xs font-bold px-2 py-1 rounded-full">{displayIssues.length} found</span>
          </div>

          {urgentIssuesCount > 0 && (
            <div className="bg-red-50 dark:bg-red-900/30 border-l-4 border-red-500 p-4 rounded-r-xl shadow-sm mb-6 flex items-center justify-between animate-in slide-in-from-top-2">
              <div className="flex items-center gap-3">
                <div className="bg-red-100 dark:bg-red-500/20 p-2 rounded-full">
                  <AlertOctagon className="w-6 h-6 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <h3 className="font-bold text-red-800 dark:text-red-300">Urgent Attention Required</h3>
                  <p className="text-sm text-red-700 dark:text-red-400">There are {urgentIssuesCount} critical (5/5 Severity) open issues in this category.</p>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayIssues.map((issue) => (
          <div key={issue.id} onClick={() => setViewingIssue(issue)} className={`bg-white dark:bg-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-all cursor-pointer ${Number(issue.severity) >= 5 && (issue.status === 'open' || issue.status === 'verified' || issue.status === 'escalated' || !issue.status) ? 'border-2 border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.15)] ring-1 ring-red-500' : 'border border-slate-200 dark:border-slate-700'}`}>
            <div className="relative h-48">
              <img 
                src={issue.imageUrl || "https://via.placeholder.com/400"} 
                alt="Issue" 
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3 right-3 flex flex-col gap-1">
                <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider shadow-sm
                  ${issue.status === 'resolved' ? 'bg-green-100 text-green-700' : 
                    issue.status === 'acknowledged' ? 'bg-blue-100 text-blue-700' : 
                    issue.status === 'escalated' ? 'bg-red-100 text-red-700' : 
                    issue.status === 'verified' ? 'bg-brand-100 text-brand-700' : 
                    'bg-slate-100 text-slate-700'}`}>
                  {issue.status || 'open'}
                </span>
                <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase shadow-sm ${issue.severity >= 4 ? 'bg-red-500 text-white' : 'bg-amber-500 text-white'}`}>
                  Sev {issue.severity || 1}
                </span>
              </div>
            </div>
            
            <div className="p-5 flex flex-col flex-grow">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-slate-900 dark:text-slate-50 text-lg line-clamp-1" title={issue.title}>{issue.title}</h3>
              </div>
              
              <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mb-3">
                <MapPin className="w-3 h-3" />
                <span className="line-clamp-1">
                  {issue.distance ? `${issue.distance.toFixed(1)} km away • ` : ''}
                  {issue.address || 'Location provided'}
                </span>
              </div>
              
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-4 line-clamp-2 flex-grow">{issue.description}</p>
              
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-700 mt-auto">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded">
                  {issue.category || 'General'}
                </div>
                <div className="flex gap-2">
                  {(issue.status === 'open' || issue.status === 'verified' || issue.status === 'escalated' || !issue.status) && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleAcknowledge(issue.id); }}
                      className="text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                    >
                      <Clock className="w-3 h-3" /> Acknowledge
                    </button>
                  )}
                  {issue.status !== 'resolved' && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); setSelectedIssue(issue); }}
                      className="text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 shadow-sm"
                    >
                      <CheckCircle className="w-3 h-3" /> Resolve
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
        {displayIssues.length === 0 && (
          <div className="col-span-full py-12 text-center text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 rounded-xl border border-dashed border-slate-300 dark:border-slate-600">
            No issues found matching your filters in this category.
          </div>
        )}
      </div>
      </div>
      )}

      {/* Resolution Modal */}
      {selectedIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-lg w-full p-6 relative">
            <button 
              onClick={() => { setSelectedIssue(null); setResolutionImage(null); setResolutionNotes(""); }} 
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:text-slate-200 text-xl font-bold"
            >
              &times;
            </button>
            
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 mb-2 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-brand-600" />
              Resolve Issue
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
              Upload photographic evidence of the completed work to mark <span className="font-semibold text-slate-900 dark:text-white">"{selectedIssue.title}"</span> as resolved.
            </p>

            <form onSubmit={handleResolve} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Resolution Photo (Required)</label>
                {resolutionImage ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img src={resolutionImage} alt="Resolution" className="w-full h-48 object-cover" />
                    <button 
                      type="button" 
                      onClick={() => setResolutionImage(null)}
                      className="absolute top-2 right-2 bg-red-500 text-white p-1.5 rounded-full hover:bg-red-600 shadow-md"
                    >
                      &times;
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors bg-slate-50/50 dark:bg-slate-800">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Camera className="w-8 h-8 text-slate-400 mb-2" />
                      <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Click to capture or upload</p>
                      <p className="text-xs text-slate-500 mt-1">Live photo verification recommended</p>
                    </div>
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageSelect} required />
                  </label>
                )}
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Resolution Notes (Optional)</label>
                <textarea 
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Describe the actions taken to resolve this issue..."
                  className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:ring-2 focus:ring-brand-500 dark:text-white"
                  rows={3}
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  type="button"
                  onClick={() => { setSelectedIssue(null); setResolutionImage(null); setResolutionNotes(""); }}
                  className="flex-1 px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={isResolving || !resolutionImage}
                  className="flex-1 px-4 py-2 bg-brand-600 text-white font-bold rounded-xl hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2 shadow-sm"
                >
                  {isResolving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                  Submit Resolution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issue Details Modal */}
      {viewingIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-2xl w-full p-6 relative max-h-[90vh] overflow-y-auto">
            <button 
              onClick={() => setViewingIssue(null)} 
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:text-slate-200 text-xl font-bold"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50 mb-4 pr-8">{viewingIssue.title}</h2>
            <div className="flex flex-wrap gap-2 mb-4">
               <span className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">{viewingIssue.category}</span>
               <span className={`text-xs font-bold px-2 py-1 rounded border ${viewingIssue.severity >= 4 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50 border-amber-200 text-amber-700'}`}>Severity {viewingIssue.severity}/5</span>
               <span className="text-xs font-bold px-2 py-1 rounded bg-blue-50 border-blue-200 text-blue-700 uppercase">{viewingIssue.status || 'open'}</span>
            </div>
            
            <div 
              onClick={() => setFullScreenImage(viewingIssue.imageUrl)}
              className="relative cursor-zoom-in group mb-6 rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-700"
            >
              <img src={viewingIssue.imageUrl || "https://via.placeholder.com/600"} className="w-full h-64 object-cover group-hover:opacity-90 transition-opacity" alt="Issue" />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                 <span className="bg-black/60 text-white font-bold px-4 py-2 rounded-lg backdrop-blur-sm flex items-center gap-2">
                   <ImageIcon className="w-4 h-4" /> View Full Screen
                 </span>
              </div>
            </div>
            
            <div className="space-y-6">
               <div>
                  <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Description</h3>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800">{viewingIssue.description}</p>
               </div>
               <div>
                  <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Location</h3>
                  <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800 flex items-start gap-3">
                     <MapPin className="w-5 h-5 mt-0.5 text-blue-500 shrink-0" />
                     <div>
                        <p className="text-slate-700 dark:text-slate-300 font-medium">{viewingIssue.address ? viewingIssue.address : 'Address not found via reverse geocoding'}</p>
                        <p className="text-sm text-slate-500 dark:text-slate-400 font-mono mt-1">
                           Coordinates: {(viewingIssue.location?.latitude || viewingIssue.location?.lat)?.toFixed(5)}, {(viewingIssue.location?.longitude || viewingIssue.location?.lng)?.toFixed(5)}
                        </p>
                        <a href={`https://maps.google.com/?q=${viewingIssue.location?.latitude || viewingIssue.location?.lat},${viewingIssue.location?.longitude || viewingIssue.location?.lng}`} target="_blank" rel="noreferrer" className="text-sm text-brand-600 hover:text-brand-700 font-bold mt-2 inline-block">
                           Open in Google Maps &rarr;
                        </a>
                     </div>
                  </div>
               </div>
            </div>

            <div className="mt-8 pt-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
               {(viewingIssue.status === 'open' || viewingIssue.status === 'verified' || viewingIssue.status === 'escalated' || !viewingIssue.status) && (
                 <button onClick={() => { handleAcknowledge(viewingIssue.id); setViewingIssue(null); }} className="px-4 py-2 bg-blue-50 text-blue-600 font-bold rounded-xl hover:bg-blue-100 transition-colors">Acknowledge Issue</button>
               )}
               {viewingIssue.status !== 'resolved' && (
                 <button onClick={() => { setSelectedIssue(viewingIssue); setViewingIssue(null); }} className="px-4 py-2 bg-brand-600 text-white font-bold rounded-xl hover:bg-brand-700 transition-colors shadow-sm">Resolve Issue</button>
               )}
            </div>
          </div>
        </div>
      )}

      {/* Full Screen Image Modal */}
      {fullScreenImage && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 animate-in fade-in" onClick={() => setFullScreenImage(null)}>
          <button 
            className="absolute top-4 right-4 text-white hover:text-gray-300 text-3xl font-bold transition-colors"
            onClick={() => setFullScreenImage(null)}
          >
            &times;
          </button>
          <img src={fullScreenImage} alt="Full Screen" className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
};

export default Municipality;

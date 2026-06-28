import React, { useState, useEffect, useMemo } from 'react';
import { Wrapper } from "@googlemaps/react-wrapper";
import { useAuth } from '../context/AuthContext';
import { Loader2, ThumbsUp, AlertTriangle, Search, Filter, MapPin, Navigation, Camera, ThumbsDown, CheckCircle } from 'lucide-react';
import { db } from '../firebase';
import { collection, query, onSnapshot, doc, updateDoc, arrayUnion, arrayRemove, increment } from 'firebase/firestore';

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

const MapComponent = ({ issues, userLoc, setSelectedIssue }) => {
  const ref = React.useRef(null);
  const [map, setMap] = useState();
  const [markers, setMarkers] = useState([]);

  useEffect(() => {
    if (ref.current && !map) {
      setMap(new window.google.maps.Map(ref.current, {
        center: userLoc || { lat: 9.9312, lng: 76.2673 },
        zoom: 12,
        mapId: 'DEMO_MAP_ID',
        disableDefaultUI: true,
        zoomControl: true,
      }));
    }
  }, [ref, map, userLoc]);

  // Recenter map if userLoc changes significantly
  useEffect(() => {
    if (map && userLoc) {
      map.setCenter(userLoc);
    }
  }, [map, userLoc]);

  useEffect(() => {
    if (map && issues) {
      // Clear old markers
      markers.forEach(m => m.setMap(null));
      const newMarkers = [];

      issues.forEach(issue => {
        if (!issue.location) return;
        let color = '#0AB68B'; // brand
        if (issue.severity >= 4) color = '#DC2626'; // red
        else if (issue.severity >= 2) color = '#F59E0B'; // orange

        const marker = new window.google.maps.Marker({
          position: { lat: issue.location.latitude || issue.location.lat, lng: issue.location.longitude || issue.location.lng },
          map,
          title: issue.title,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: issue.reportedVia === 'whatsapp' ? 10 : 8 + (issue.severity * 1.5),
            fillColor: color,
            fillOpacity: 0.9,
            strokeWeight: issue.reportedVia === 'whatsapp' ? 2.5 : 2,
            strokeColor: issue.reportedVia === 'whatsapp' ? '#25D366' : '#FFFFFF'
          }
        });

        marker.addListener("click", () => {
          setSelectedIssue(issue);
          map.panTo(issue.location);
          map.setZoom(15);
        });
        newMarkers.push(marker);
      });
      setMarkers(newMarkers);
    }
  }, [map, issues]); // intentionally excluding markers from dep to avoid loop

  return <div ref={ref} className="w-full h-full" />;
};

const MapView = () => {
  const { currentUser } = useAuth();
  const [allIssues, setAllIssues] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [radius, setRadius] = useState(10); // 10 km default
  const [statusFilter, setStatusFilter] = useState("all");
  const [userLoc, setUserLoc] = useState(null);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  // 1. Get User Location
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => {
          console.warn("Location error:", err);
          setUserLoc({ lat: 9.9312, lng: 76.2673 }); // Fallback to Ernakulam
        }
      );
    } else {
      setUserLoc({ lat: 9.9312, lng: 76.2673 });
    }
  }, []);

  // 2. Fetch Issues Real-time
  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, 'issues'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const raw = [];
      snapshot.forEach(doc => raw.push({ id: doc.id, ...doc.data() }));
      setAllIssues(raw);
    });
    return () => unsubscribe();
  }, []);

  // 3. Filter Issues
  const filteredIssues = useMemo(() => {
    return allIssues.filter(issue => {
      if (userLoc && issue.location) {
        const issueLat = issue.location.latitude || issue.location.lat;
        const issueLng = issue.location.longitude || issue.location.lng;
        const dist = getDistance(userLoc.lat, userLoc.lng, issueLat, issueLng);
        issue.distance = dist; // attach distance for sorting/display
        if (dist > radius) return false;
      }
      // Status filter
      if (statusFilter !== "all") {
        if (statusFilter === "open" && (issue.status === "resolved" || issue.status === "acknowledged" || issue.status === "escalated")) return false;
        if (statusFilter !== "open" && issue.status !== statusFilter) return false;
      }
      // Search filter
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchTitle = issue.title?.toLowerCase().includes(q);
        const matchDesc = issue.description?.toLowerCase().includes(q);
        const matchCat = issue.category?.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchCat) return false;
      }
      return true;
    }).sort((a, b) => (a.distance || 0) - (b.distance || 0)); // Sort by closest
  }, [allIssues, searchQuery, radius, userLoc, statusFilter]);

  const [detailedIssue, setDetailedIssue] = useState(null);
  const [fullscreenImage, setFullscreenImage] = useState(null);
  const [verifyPopupIssue, setVerifyPopupIssue] = useState(null);
  const [verifyImage, setVerifyImage] = useState(null);
  const [isVerifyingAI, setIsVerifyingAI] = useState(false);
  const [verifyLoadingText, setVerifyLoadingText] = useState("AI is analyzing image...");

  const handleQuickVerify = async (issue) => {
    try {
      const ref = doc(db, 'issues', issue.id);
      await updateDoc(ref, {
        upvotes: increment(1),
        upvotedBy: arrayUnion(currentUser.uid)
      });
      alert("Issue verified successfully! Thank you for contributing.");
      setVerifyPopupIssue(null);
    } catch (e) {
      console.error("Verification failed:", e);
      alert("Verification failed.");
    }
  };

  const handleImageVerify = async (provider = 'gemini') => {
    if (!verifyImage) return alert("Please select an image first.");
    setIsVerifyingAI(true);
    if (provider === 'groq') {
      setVerifyLoadingText("Gemini busy. Switching to Groq AI...");
    } else {
      setVerifyLoadingText("AI is analyzing image...");
    }
    
    try {
      const res = await fetch(`/api/verify-image?provider=${provider}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          issueId: verifyPopupIssue.id,
          imageUrl: verifyImage,
          userId: currentUser.uid
        })
      });
      const data = await res.json();
      
      if (data.fallbackNeeded && provider === 'gemini') {
        return handleImageVerify('groq');
      }
      
      if (data.success && data.matches) {
        alert(`Success! AI confirmed the image matches. You earned +10 points!`);
        setVerifyPopupIssue(null);
      } else {
        alert(`AI Verification Failed: ${data.reasoning || 'Image does not match the original issue.'}`);
      }
    } catch (e) {
      console.error("AI verify error", e);
      alert("Something went wrong during AI analysis.");
    } finally {
      setIsVerifyingAI(false);
      setVerifyImage(null);
    }
  };

  const onImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setVerifyImage(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const toggleQuickVerify = async (e, issue) => {
    e.stopPropagation();
    if (!currentUser) return alert("Please sign in to verify issues.");
    if (issue.userId === currentUser.uid) return alert("You cannot verify your own report.");
    
    const issueLat = issue.location?.latitude || issue.location?.lat;
    const issueLng = issue.location?.longitude || issue.location?.lng;
    
    if (userLoc && issueLat && issueLng) {
      const dist = getDistance(userLoc.lat, userLoc.lng, issueLat, issueLng);
      const hasVerified = issue.upvotedBy?.includes(currentUser.uid);
      
      // Only enforce 100m rule when trying to ADD a verify, not when removing it
      if (!hasVerified && dist > 0.1) {
        return alert(`You must be within 100 meters of the issue to verify it on ground. (You are ${(dist * 1000).toFixed(0)}m away)`);
      }
    } else if (!issue.upvotedBy?.includes(currentUser.uid)) {
       return alert("Your location is required to verify this issue.");
    }
    
    try {
      const ref = doc(db, 'issues', issue.id);
      const hasVerified = issue.upvotedBy?.includes(currentUser.uid);
      
      if (hasVerified) {
        // Undo verify
        await updateDoc(ref, {
          upvotes: increment(-1),
          upvotedBy: arrayRemove(currentUser.uid)
        });
      } else {
        // Open the popup if not verified yet
        setVerifyPopupIssue(issue);
      }
    } catch (e) {
      console.error("Toggle verify failed:", e);
    }
  };

  const toggleFakeIssue = async (e, issue) => {
    e.stopPropagation();
    if (!currentUser) return alert("Please sign in to mark issues.");
    if (issue.userId === currentUser.uid) return alert("You cannot flag your own report.");
    
    const issueLat = issue.location?.latitude || issue.location?.lat;
    const issueLng = issue.location?.longitude || issue.location?.lng;
    
    if (userLoc && issueLat && issueLng) {
      const dist = getDistance(userLoc.lat, userLoc.lng, issueLat, issueLng);
      const hasDownvoted = issue.downvotedBy?.includes(currentUser.uid);
      
      // Only enforce 100m rule when trying to ADD a fake flag, not when removing it
      if (!hasDownvoted && dist > 0.1) {
        return alert(`You must be within 100 meters of the issue to flag it. (You are ${(dist * 1000).toFixed(0)}m away)`);
      }
    } else if (!issue.downvotedBy?.includes(currentUser.uid)) {
       return alert("Your location is required to flag this issue.");
    }
    
    try {
      const ref = doc(db, 'issues', issue.id);
      const hasDownvoted = issue.downvotedBy?.includes(currentUser.uid);
      
      if (hasDownvoted) {
        // Undo fake mark
        await updateDoc(ref, {
          downvotes: increment(-1),
          downvotedBy: arrayRemove(currentUser.uid)
        });
      } else {
        // Mark as fake
        await updateDoc(ref, {
          downvotes: increment(1),
          downvotedBy: arrayUnion(currentUser.uid)
        });
      }
    } catch (e) {
      console.error("Toggle fake failed:", e);
    }
  };

  if (!apiKey || apiKey === "...") {
    return (
      <div className="flex flex-col items-center justify-center h-64 bg-white dark:bg-slate-800 rounded-xl border border-amber-200">
        <AlertTriangle className="h-12 w-12 text-amber-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">Map Unavailable</h2>
        <p className="text-slate-500 dark:text-slate-400">Google Maps API key is missing in .env</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col-reverse lg:flex-row gap-4 lg:gap-6 h-[calc(100vh-180px)] lg:h-[calc(100vh-100px)] relative">
      {/* Sidebar: Search, Filter & List */}
      <div className="w-full lg:w-1/3 flex flex-col bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden h-[60%] lg:h-full flex-1">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 shrink-0">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-lg text-slate-900 dark:text-slate-50 flex items-center gap-2"><Navigation className="w-5 h-5 text-brand-600"/> Discover Issues</h2>
            <button 
              className="lg:hidden p-2 text-slate-500 hover:text-brand-600 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700"
              onClick={() => setShowFiltersMobile(!showFiltersMobile)}
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
          
          <div className={`${showFiltersMobile ? 'block' : 'hidden'} lg:block`}>
            <div className="relative mb-3">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search issues, categories..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-transparent dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Radius:</span>
                <select 
                  value={radius} 
                  onChange={(e) => setRadius(Number(e.target.value))}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 block p-2"
                >
                  <option value={5}>Within 5 km</option>
                  <option value={10}>Within 10 km</option>
                  <option value={25}>Within 25 km</option>
                  <option value={50}>Within 50 km</option>
                  <option value={9999}>Everywhere</option>
                </select>
              </div>
              
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Status:</span>
                <select 
                  value={statusFilter} 
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 block p-2"
                >
                  <option value="all">All</option>
                  <option value="open">Open</option>
                  <option value="acknowledged">Acknowledged</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50 dark:bg-slate-900/50 min-h-0 relative z-10 scroll-smooth">
          {filteredIssues.length === 0 ? (
             <div className="text-center text-slate-500 dark:text-slate-400 py-8">No issues found matching your filters.</div>
          ) : (
            filteredIssues.map(issue => (
              <div 
                key={issue.id} 
                onClick={() => setSelectedIssue(issue)}
                className={`bg-white dark:bg-slate-800 border ${selectedIssue?.id === issue.id ? 'border-brand-500 ring-1 ring-brand-500' : 'border-slate-200 dark:border-slate-700'} p-4 rounded-xl shadow-sm cursor-pointer hover:shadow-md transition-all`}
              >
                <div className="flex justify-between items-start mb-1">
                  <h3 onClick={(e) => { e.stopPropagation(); setDetailedIssue(issue); }} className="font-bold text-slate-900 dark:text-slate-50 line-clamp-1 cursor-pointer hover:text-brand-600 hover:underline">{issue.title}</h3>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${issue.severity >= 4 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>Sev {issue.severity}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1">
                  <MapPin className="w-3 h-3"/> {issue.distance ? `${issue.distance.toFixed(1)} km away` : 'Location unknown'}
                </p>
                
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                  <span className="text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded">{issue.category}</span>
                  <div className="flex items-center gap-2">
                    {issue.status === 'resolved' ? (
                      <span className="text-xs font-bold text-green-700 bg-green-100 border border-green-200 px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-sm">
                        <CheckCircle className="w-3 h-3" /> Resolved
                      </span>
                    ) : issue.status === 'acknowledged' ? (
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-lg flex items-center shadow-sm uppercase tracking-wider">
                        Work in Progress
                      </span>
                    ) : (
                      <>
                        <button 
                          onClick={(e) => toggleQuickVerify(e, issue)}
                          className={`flex items-center gap-1 text-[10px] sm:text-xs font-bold px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg transition-colors ${
                            issue.upvotedBy?.includes(currentUser?.uid) 
                              ? 'bg-brand-100 text-brand-700' 
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-brand-50 hover:text-brand-600'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" /> <span className="hidden sm:inline">{issue.upvotedBy?.includes(currentUser?.uid) ? 'Verified' : 'Verify'}</span> ({issue.upvotes || 0})
                        </button>
                        <button 
                          onClick={(e) => toggleFakeIssue(e, issue)}
                          className={`flex items-center gap-1 text-[10px] sm:text-xs font-bold px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg transition-colors ${
                            issue.downvotedBy?.includes(currentUser?.uid) 
                              ? 'bg-red-100 text-red-700' 
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600'
                          }`}
                        >
                          <ThumbsDown className="w-3 h-3" /> <span className="hidden sm:inline">Fake</span> ({issue.downvotes || 0})
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Map View */}
      <div className="w-full lg:w-2/3 h-[40%] lg:h-full rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-700 relative shrink-0">
        <Wrapper apiKey={apiKey} render={(status) => {
          if (status === "LOADING") return <div className="flex justify-center items-center h-full bg-slate-50 dark:bg-slate-900"><Loader2 className="animate-spin text-brand-600 h-8 w-8" /></div>;
          if (status === "FAILURE") return <div className="flex items-center justify-center h-full">Error loading maps</div>;
          return <MapComponent issues={filteredIssues} userLoc={userLoc} setSelectedIssue={setSelectedIssue} />;
        }} />

        {/* Selected Issue Overlay on Map */}
        {selectedIssue && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-white/95 dark:bg-slate-800/95 backdrop-blur p-4 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-sm w-[90%] animate-in slide-in-from-bottom-4">
            <button onClick={() => setSelectedIssue(null)} className="absolute top-2 right-3 text-slate-400 hover:text-slate-700 dark:text-slate-200 font-bold text-lg">&times;</button>
            <div className="flex gap-4">
               <img src={selectedIssue.imageUrl || "https://via.placeholder.com/100"} alt="Issue" className="w-20 h-20 object-cover rounded-lg shadow-sm" />
               <div className="flex-1">
                 <h3 onClick={() => setDetailedIssue(selectedIssue)} className="font-bold text-slate-900 dark:text-slate-50 text-sm leading-tight mb-1 cursor-pointer hover:text-brand-600 hover:underline">{selectedIssue.title}</h3>
                 <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mb-2">{selectedIssue.description}</p>
                 <div className="flex gap-1 flex-wrap mt-1">
                   <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      selectedIssue.status === 'resolved' ? 'text-green-700 bg-green-100' : 
                      selectedIssue.status === 'escalated' ? 'text-red-700 bg-red-100' : 
                      selectedIssue.status === 'verified' ? 'text-blue-700 bg-blue-100' : 
                      selectedIssue.status === 'acknowledged' ? 'text-amber-700 bg-amber-100' :
                      'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800'
                    }`}>
                      {selectedIssue.status === 'acknowledged' ? 'Work in Progress' : selectedIssue.status}
                    </span>
                    {selectedIssue.verifiedWithPhoto && (
                       <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider text-brand-700 bg-brand-100 border border-brand-200">
                         Verified with Photo
                       </span>
                    )}
                  </div>
               </div>
            </div>
          </div>
        )}
      </div>

      {/* Verify Popup Modal */}
      {verifyPopupIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 relative">
            <button onClick={() => { setVerifyPopupIssue(null); setVerifyImage(null); }} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:text-slate-200 text-xl font-bold">&times;</button>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 mb-2">Verify Issue</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">You are verifying: <span className="font-bold text-slate-800 dark:text-slate-100">{verifyPopupIssue.title}</span>.</p>

            <div className="flex flex-col gap-4">
               {/* Option 1: AI Photo Verify */}
               <div className="border-2 border-brand-500 rounded-xl p-4 bg-brand-50 relative overflow-hidden">
                 <div className="absolute top-0 right-0 bg-brand-500 text-white text-[10px] font-bold px-2 py-1 rounded-bl-lg">+10 Points</div>
                 <h3 className="font-bold text-brand-900 mb-1 flex items-center gap-2"><Camera className="w-4 h-4" /> AI Photo Verification</h3>
                 <p className="text-xs text-brand-700 mb-4">Upload a live photo of this issue. Our AI will analyze it to confirm it matches, granting you reputation points!</p>
                 
                 {isVerifyingAI ? (
                    <div className="flex flex-col items-center justify-center p-4 bg-white dark:bg-slate-800 rounded-lg border border-brand-200">
                      <Loader2 className="w-6 h-6 text-brand-600 animate-spin mb-2" />
                      <span className="text-sm font-semibold text-brand-700 text-center">{verifyLoadingText}</span>
                    </div>
                 ) : verifyImage ? (
                    <div className="flex flex-col gap-2">
                      <img 
                        src={verifyImage} 
                        alt="Verification" 
                        onClick={() => setFullscreenImage(verifyImage)}
                        className="w-full h-auto max-h-64 object-contain rounded-lg border border-brand-200 cursor-pointer hover:opacity-90 transition-opacity" 
                      />
                      <button onClick={handleImageVerify} className="w-full bg-brand-600 text-white font-bold py-2 rounded-lg hover:bg-brand-700 shadow-sm transition-colors">
                        Submit for AI Analysis
                      </button>
                    </div>
                 ) : (
                    <label className="w-full bg-white dark:bg-slate-800 text-brand-700 border border-brand-300 font-bold py-2 rounded-lg hover:bg-brand-100 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm">
                      <Camera className="w-4 h-4" /> Capture / Upload Photo
                      <input type="file" accept="image/*" capture="environment" className="hidden" onChange={onImageSelect} />
                    </label>
                 )}
               </div>

               <div className="flex items-center justify-center">
                 <span className="text-slate-400 text-xs font-medium uppercase tracking-wider bg-white dark:bg-slate-800 px-2">OR</span>
               </div>

               {/* Option 2: Quick Verify */}
               <button 
                 onClick={() => handleQuickVerify(verifyPopupIssue)}
                 className="w-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold py-3 rounded-xl hover:bg-slate-200 dark:bg-slate-700 transition-colors flex items-center justify-center gap-2 border border-slate-300 dark:border-slate-600"
               >
                 <ThumbsUp className="w-4 h-4" /> Quick Verify (No Points)
               </button>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Issue Modal */}
      {detailedIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-2xl w-full max-h-[90vh] overflow-y-auto relative">
            <button onClick={() => setDetailedIssue(null)} className="sticky top-4 right-4 float-right text-slate-400 hover:text-slate-700 dark:text-slate-200 text-2xl font-bold bg-white/80 dark:bg-slate-800/80 rounded-full w-8 h-8 flex items-center justify-center backdrop-blur-sm z-10">&times;</button>
            
            <div className="p-6">
              <div className="flex items-center gap-2 mb-3">
                <span className={`text-xs font-bold px-2 py-1 rounded-full ${detailedIssue.severity >= 4 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>Severity {detailedIssue.severity}</span>
                <span className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded">{detailedIssue.category}</span>
                <span className={`text-xs font-bold px-2 py-1 rounded uppercase tracking-wider ${
                    detailedIssue.status === 'resolved' ? 'text-green-700 bg-green-100' : 
                    detailedIssue.status === 'escalated' ? 'text-red-700 bg-red-100' : 
                    detailedIssue.status === 'verified' ? 'text-blue-700 bg-blue-100' : 
                    detailedIssue.status === 'acknowledged' ? 'text-amber-700 bg-amber-100' :
                    'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800'
                }`}>{detailedIssue.status === 'acknowledged' ? 'Work in Progress' : detailedIssue.status}</span>
              </div>
              
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50 mb-2">{detailedIssue.title}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-6">
                <MapPin className="w-4 h-4" /> {detailedIssue.address || (detailedIssue.location ? `${(detailedIssue.location.latitude || detailedIssue.location.lat).toFixed(4)}, ${(detailedIssue.location.longitude || detailedIssue.location.lng).toFixed(4)}` : 'Unknown Location')}
              </p>

              <div className="bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 p-4 rounded-xl mb-6">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Description / AI Analysis</h3>
                <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">{detailedIssue.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-brand-50 border border-brand-100 p-3 rounded-xl flex items-center gap-3">
                  <div className="bg-brand-100 p-2 rounded-lg text-brand-600"><ThumbsUp className="w-5 h-5"/></div>
                  <div>
                    <p className="text-xs text-brand-600 font-bold uppercase">Upvotes</p>
                    <p className="text-xl font-bold text-brand-900">{detailedIssue.upvotes || 0}</p>
                  </div>
                </div>
                <div className="bg-red-50 border border-red-100 p-3 rounded-xl flex items-center gap-3">
                  <div className="bg-red-100 p-2 rounded-lg text-red-600"><ThumbsDown className="w-5 h-5"/></div>
                  <div>
                    <p className="text-xs text-red-600 font-bold uppercase">Fake Flags</p>
                    <p className="text-xl font-bold text-red-900">{detailedIssue.downvotes || 0}</p>
                  </div>
                </div>
              </div>

              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 mb-3 border-b border-slate-100 dark:border-slate-700 pb-2">Photographic Evidence</h3>
              <div className="space-y-4">
                {/* Original Image */}
                <div>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">Original Report</p>
                  <img 
                    src={detailedIssue.imageUrl} 
                    alt="Original Issue" 
                    onClick={() => setFullscreenImage(detailedIssue.imageUrl)}
                    className="w-full h-auto max-h-[400px] object-contain rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:opacity-90 transition-opacity" 
                  />
                </div>
                
                {/* Verification Images */}
                {detailedIssue.verificationImages && detailedIssue.verificationImages.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-brand-600 mb-2 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> AI Verified Photos</p>
                    <div className="grid grid-cols-2 gap-2">
                      {detailedIssue.verificationImages.map((img, idx) => (
                        <img 
                          key={idx} 
                          src={img} 
                          alt={`Verification ${idx}`} 
                          onClick={() => setFullscreenImage(img)}
                          className="w-full h-auto max-h-48 object-contain rounded-xl border-2 border-brand-200 cursor-pointer hover:opacity-90 transition-opacity" 
                        />
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Resolution Image & Notes */}
                {detailedIssue.status === 'resolved' && detailedIssue.resolutionImageUrl && (
                  <div className="mt-4 border-t border-slate-100 dark:border-slate-700 pt-4">
                    <p className="text-xs font-bold text-green-600 mb-2 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Resolved by Municipality</p>
                    <img 
                      src={detailedIssue.resolutionImageUrl} 
                      alt="Resolution" 
                      onClick={() => setFullscreenImage(detailedIssue.resolutionImageUrl)}
                      className="w-full h-auto max-h-[400px] object-contain rounded-xl border-4 border-green-200 cursor-pointer hover:opacity-90 transition-opacity" 
                    />
                    {detailedIssue.resolutionNotes && (
                      <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800 rounded-lg text-sm text-green-800 dark:text-green-300">
                        <span className="font-bold">Official Notes:</span> {detailedIssue.resolutionNotes}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Modal */}
      {fullscreenImage && (
        <div 
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-sm animate-in fade-in cursor-zoom-out p-4"
          onClick={() => setFullscreenImage(null)}
        >
          <button 
            onClick={(e) => { e.stopPropagation(); setFullscreenImage(null); }} 
            className="absolute top-4 right-4 text-white/70 hover:text-white text-4xl font-bold z-10 p-2"
          >
            &times;
          </button>
          <img 
            src={fullscreenImage} 
            alt="Fullscreen" 
            className="max-w-full max-h-[90vh] object-contain rounded-sm shadow-2xl" 
            onClick={(e) => e.stopPropagation()} 
          />
        </div>
      )}
    </div>
  );
};

export default MapView;

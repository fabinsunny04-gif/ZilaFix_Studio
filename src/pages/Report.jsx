import React, { useState, useRef, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { useAuth } from '../context/AuthContext';
import { Camera, MapPin, CheckCircle, Loader2, AlertTriangle, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Report = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [imageSrc, setImageSrc] = useState(null);
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [fullscreenImage, setFullscreenImage] = useState(null);
  const [userDescription, setUserDescription] = useState('');
  const [loadingText, setLoadingText] = useState("Initializing AI Scan...");
  const [progress, setProgress] = useState(0);
  const webcamRef = useRef(null);

  useEffect(() => {
    if (loading) {
      let currentProgress = 0;
      const interval = setInterval(() => {
        currentProgress += Math.random() * 5 + 2;
        if (currentProgress > 95) currentProgress = 95;
        setProgress(currentProgress);

        if (currentProgress < 30) setLoadingText("Encrypting & uploading image data...");
        else if (currentProgress < 60) setLoadingText("Running Vision AI Architecture Scan...");
        else if (currentProgress < 85) setLoadingText("Calculating severity index & categorizing...");
        else setLoadingText("Registering report in secure database...");
      }, 250);
      return () => clearInterval(interval);
    } else {
      setProgress(0);
      setLoadingText("Initializing AI Scan...");
    }
  }, [loading]);

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current.getScreenshot();
    setImageSrc(imageSrc);
    setStep(2);
  }, [webcamRef]);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImageSrc(reader.result);
        setStep(2);
      };
      reader.readAsDataURL(file);
    }
  };

  const getLocation = () => {
    setLoading(true);
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
          setLoading(false);
          setStep(3);
        },
        (error) => {
          console.error("Error getting location:", error);
          alert("Could not get location. Using default.");
          setLocation({ lat: 9.9312, lng: 76.2673 }); // Ernakulam
          setLoading(false);
          setStep(3);
        }
      );
    } else {
      alert("Geolocation is not available");
      setLoading(false);
    }
  };

  const submitReport = async (providerArg) => {
    const provider = typeof providerArg === 'string' ? providerArg : 'gemini';
    setLoading(true);
    if (provider === 'groq') {
      setLoadingText("High demand on Gemini. Switching to Groq AI fallback...");
    } else {
      setLoadingText("Initializing AI Scan...");
    }

    let isFallingBack = false;

    try {
      let imageUrl = imageSrc || "https://via.placeholder.com/400";

      // 2. Submit report
      const reportRes = await fetch('/api/report?provider=' + provider, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser?.uid,
          userEmail: currentUser?.email,
          userName: currentUser?.displayName,
          imageUrl,
          location,
          address: "Fetching via Maps API...",
          userDescription
        })
      });

      const data = await reportRes.json();

      if (data.error) {
        alert("Error: " + data.error);
        setStep(1);
        return;
      }

      if (data.fallbackNeeded && provider === 'gemini') {
        isFallingBack = true;
        // Automatically switch to Groq
        return submitReport('groq');
      }

      setResult(data);
      setStep(4);
    } catch (error) {
      console.error("Submission failed", error);
      alert("Failed to submit report. Please check your connection.");
      setStep(1);
    } finally {
      if (!isFallingBack) {
        setLoading(false);
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full pb-20 px-4 md:px-6 lg:px-8 pt-4 md:pt-8">
      <div className="mb-8 flex justify-between items-center relative max-w-xl mx-auto px-4 sm:px-0">
        <div className="absolute left-4 right-4 sm:left-0 sm:right-0 top-1/2 h-1 bg-slate-200 dark:bg-slate-700 -z-10 -translate-y-1/2"></div>
        {[1, 2, 3].map(i => (
          <div key={i} className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= i ? 'bg-brand-600 text-white shadow-md' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'}`}>
            {i}
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-12 gap-6 items-start">
        {/* Mobile Banner (Top) */}
        {step === 1 && (
          <div className="w-full bg-gradient-to-r from-brand-500 to-blue-500 rounded-xl p-4 text-white shadow-lg flex items-center justify-between md:hidden">
            <div className="flex-1 pr-4">
              <h3 className="font-bold text-base sm:text-lg flex items-center gap-1 sm:gap-2 mb-1">📸 Report & Earn!</h3>
              <p className="text-xs sm:text-sm opacity-90 mb-3">Capture issues to get +50 Pts.</p>
              <button onClick={() => navigate('/rewards-info')} className="text-xs font-bold bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-full backdrop-blur-sm transition-colors border border-white/30">
                Know More &rarr;
              </button>
            </div>
            <div className="bg-white/20 px-4 py-3 rounded-xl backdrop-blur-sm font-extrabold text-sm border border-white/30 shadow-inner">
              +50 Pts
            </div>
          </div>
        )}

        <div className={`transition-all duration-300 w-full ${step === 1 ? 'md:col-span-7 lg:col-span-8' : 'md:col-span-12 max-w-2xl mx-auto'}`}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-5 sm:p-6">
            {step === 1 && (
              <div className="flex flex-col items-center">

                <h2 className="text-xl sm:text-2xl font-bold mb-3 sm:mb-4 flex items-center gap-2"><Camera className="text-brand-600 w-5 h-5 sm:w-6 sm:h-6" /> Capture Issue</h2>
                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden mb-4 aspect-[3/4] sm:aspect-[4/3] max-h-[60vh] relative">
                  <Webcam
                    audio={false}
                    ref={webcamRef}
                    screenshotFormat="image/jpeg"
                    videoConstraints={{ facingMode: "environment" }}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="w-full flex flex-col sm:flex-row gap-3">
                  <button onClick={capture} className="w-full sm:flex-1 bg-brand-600 hover:bg-brand-700 text-white font-bold py-3 rounded-xl shadow-md transition-all text-sm sm:text-base">
                    Take Photo
                  </button>
                  <label className="w-full sm:flex-1 bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold py-3 rounded-xl transition-all text-center cursor-pointer flex items-center justify-center text-sm sm:text-base">
                    Upload Image
                    <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                  </label>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col items-center animate-in fade-in">
                <h2 className="text-xl sm:text-2xl font-bold mb-3 sm:mb-4 flex items-center gap-2"><MapPin className="text-blue-600 w-5 h-5 sm:w-6 sm:h-6" /> Add Location</h2>
                <img src={imageSrc} alt="Captured" className="w-full max-h-[40vh] sm:max-h-[50vh] object-contain bg-slate-100 dark:bg-slate-800 rounded-lg mb-4" />
                <button onClick={getLocation} disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md transition-all flex justify-center items-center gap-2 text-sm sm:text-base">
                  {loading ? <Loader2 className="animate-spin" /> : "Use My Location"}
                </button>
                <button onClick={() => setStep(1)} className="mt-4 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors">Retake Photo</button>
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col items-center animate-in fade-in">
                <h2 className="text-xl sm:text-2xl font-bold mb-3 sm:mb-4">Review & Submit</h2>

                <div className="relative w-full mb-3 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm bg-white dark:bg-slate-800 cursor-pointer hover:opacity-90 transition-opacity" onClick={() => setFullscreenImage(imageSrc)}>
                  <img src={imageSrc} alt="Captured" className={`w-full h-auto max-h-[35vh] sm:max-h-64 object-contain transition-all duration-500 ${loading ? 'opacity-30 blur-[2px]' : ''}`} />

                  {loading && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
                      {/* The AI Scan Line */}
                      <div className="absolute left-0 w-full h-0.5 bg-brand-400 shadow-[0_0_12px_3px_rgba(10,182,139,0.8)] transition-all duration-300 ease-linear" style={{ top: `${progress}%` }}></div>

                      <Loader2 className="w-10 h-10 text-brand-400 animate-spin mb-3 drop-shadow-lg" />
                      <p className="text-white font-bold text-sm tracking-wide text-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] px-4">{loadingText}</p>

                      <div className="w-3/4 bg-slate-800/80 rounded-full h-1.5 mt-4 overflow-hidden border border-slate-600/50">
                        <div className="bg-brand-400 h-1.5 rounded-full transition-all duration-300 ease-out" style={{ width: `${progress}%` }}></div>
                      </div>
                      <p className="text-brand-400 text-[10px] font-mono mt-2">{Math.floor(progress)}% COMPLETE</p>
                    </div>
                  )}
                </div>

                <p className="text-slate-600 dark:text-slate-300 text-sm w-full bg-slate-50 dark:bg-slate-900 p-3 rounded-lg mb-4 font-mono border border-slate-200 dark:border-slate-700">
                  <MapPin className={`inline-block w-4 h-4 mr-1 ${loading ? 'text-slate-400' : 'text-blue-500'}`} />
                  GPS: {location?.lat.toFixed(4)}, {location?.lng.toFixed(4)}
                </p>

                <div className="w-full mb-6">
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">Additional Details (Optional)</label>
                  <textarea
                    value={userDescription}
                    onChange={(e) => setUserDescription(e.target.value)}
                    disabled={loading}
                    placeholder="Add any extra context about the issue..."
                    className="w-full p-3 bg-transparent text-slate-900 dark:text-slate-50 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none resize-none h-24 text-sm disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:border-slate-100 dark:disabled:border-slate-700 transition-colors"
                  ></textarea>
                </div>

                <button onClick={submitReport} disabled={loading} className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold py-3 rounded-xl shadow-md transition-all flex justify-center items-center gap-2 disabled:bg-slate-800 disabled:shadow-none text-sm sm:text-base">
                  {loading ? "Processing..." : "Submit Report"}
                </button>
              </div>
            )}

            {step === 4 && result && (
              <div className="flex flex-col items-center text-center animate-in zoom-in duration-300">
                {result.aiEscalated ? (
                  <>
                    <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 shadow-[0_0_20px_rgba(220,38,38,0.4)]">
                      <AlertTriangle className="w-10 h-10" />
                    </div>
                    <h2 className="text-2xl font-bold text-red-600 dark:text-red-400 mb-2">AI Flagged</h2>
                    <p className="text-slate-600 dark:text-slate-300 mb-6 font-medium">Warning: The uploaded image does not appear to be a valid civic issue. Report discarded.</p>

                    <div className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 mb-6 text-left">
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1"><AlertTriangle className="w-4 h-4" /> AI Analysis Notes</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{result.aiResult?.description || result.error}</p>
                    </div>

                    <button onClick={() => { setStep(1); setResult(null); setImageSrc(null); }} className="w-full bg-slate-100 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 hover:bg-slate-200 dark:bg-slate-700 font-bold py-3 rounded-xl shadow-sm transition-all text-slate-700 dark:text-slate-200 text-sm sm:text-base">
                      Try Again
                    </button>
                  </>
                ) : (
                  <>
                    <div className="w-20 h-20 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center mb-6">
                      <CheckCircle className="w-10 h-10" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50 mb-2">Issue Reported!</h2>
                    <p className="text-slate-500 dark:text-slate-400 mb-6">Thank you for making the city better.</p>

                    <div className="w-full bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl p-6 mb-6 text-white shadow-lg animate-in slide-in-from-bottom-4 zoom-in duration-500 delay-300 relative overflow-hidden">
                      <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/20 rounded-full blur-2xl"></div>
                      <h3 className="text-xl sm:text-2xl font-extrabold mb-1 drop-shadow-md">+50 Points Earned! 🎉</h3>
                      <p className="font-medium opacity-90 mb-4 drop-shadow-sm text-sm sm:text-base">You've unlocked the "First Reporter" badge!</p>

                      <button onClick={() => navigate('/dashboard')} className="bg-white text-orange-600 hover:bg-orange-50 font-bold py-2 px-6 rounded-full shadow-md transition-all transform hover:scale-105 active:scale-95 text-xs sm:text-sm">
                        Check Your Score
                      </button>
                    </div>

                    <div className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 mb-6 text-left">
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1"><CheckCircle className="w-4 h-4" /> AI Analysis Result</h3>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">{result.aiResult?.category}</span>
                        <span className={`text-xs font-bold px-2 py-1 rounded-full ${result.aiResult?.severity >= 4 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                          Severity {result.aiResult?.severity}/5
                        </span>
                      </div>
                      <p className="font-bold text-slate-900 dark:text-slate-50 mb-1 mt-3 text-sm sm:text-base">{result.aiResult?.title}</p>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mb-4">{result.aiResult?.description}</p>

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                        <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-blue-500 shrink-0" /> <span className="truncate">Location: {location?.lat.toFixed(4)}, {location?.lng.toFixed(4)}</span>
                        </p>
                      </div>
                    </div>

                    <button onClick={() => navigate('/map')} className="w-full bg-white dark:bg-slate-800 border-2 border-brand-600 text-brand-600 hover:bg-brand-50 font-bold py-3 rounded-xl shadow-sm transition-all text-sm sm:text-base">
                      View on Map
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Sidebar & Mobile Guidelines (Bottom) */}
        {step === 1 && (
          <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-5 mt-6 md:mt-0">
            {/* Desktop Banner */}
            <div className="hidden md:flex w-full bg-gradient-to-br from-brand-500 to-blue-600 rounded-2xl p-6 text-white shadow-lg flex-col hover:shadow-xl transition-shadow relative overflow-hidden border border-brand-400/50">
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-white/20 rounded-full blur-2xl"></div>
              <div className="flex justify-between items-start mb-5 z-10">
                <div>
                  <h3 className="font-extrabold text-xl flex items-center gap-2 mb-1">📸 Report & Earn Rewards!</h3>
                  <p className="text-sm opacity-90">Capture civic issues and get +50 Points.</p>
                </div>
                <div className="bg-white/20 px-3 py-2 rounded-xl backdrop-blur-sm font-extrabold text-lg border border-white/30 shadow-inner">
                  +50
                </div>
              </div>
              <button onClick={() => navigate('/rewards-info')} className="w-full text-sm font-bold bg-white text-brand-600 hover:bg-brand-50 py-3 rounded-xl transition-colors shadow-md z-10">
                View Rewards Info &rarr;
              </button>
            </div>

            {/* Guidelines (Mobile & Desktop) */}
            <div className="bg-slate-50 dark:bg-slate-800/80 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 text-sm shadow-sm h-full">
              <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2 text-base">
                <Info className="w-5 h-5 text-brand-500" /> Image Guidelines
              </h4>
              <ul className="space-y-4 text-slate-600 dark:text-slate-400">
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                  <span>Capture clear, well-lit photos of civic issues (e.g., potholes, pipe leakage, infrastructure collapse, waste in public places, etc.).</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                  <span>Ensure the problem is clearly visible and centered in the frame for accurate AI severity assessment.</span>
                </li>
                <li className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <span>Do not upload blurry images, selfies, or screenshots. AI will reject them.</span>
                </li>
              </ul>
            </div>
          </div>
        )}
      </div>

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

export default Report;

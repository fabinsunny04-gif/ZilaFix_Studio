import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Camera, Map, ShieldAlert, Zap, MessageCircle, Smartphone, CheckCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Landing = () => {
  const { currentUser } = useAuth();

  if (currentUser) {
    return <Navigate to="/dashboard" />;
  }

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8 animate-in fade-in duration-500">
      <div className="text-center max-w-3xl">
        <ShieldAlert className="h-20 w-20 text-brand-600 mx-auto mb-6" />
        <h1 className="text-5xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight mb-4">
          Snap. Report. <span className="text-brand-600">Resolve.</span>
        </h1>
        <p className="text-xl text-slate-600 dark:text-slate-300 mb-8">
          The hyperlocal civic issue reporting platform for Indian citizens. Powered by AI to categorize, escalate, and resolve problems faster.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
          <Link to="/report" className="bg-brand-600 hover:bg-brand-700 text-white font-bold py-3 px-8 rounded-xl shadow-lg transition-transform hover:-translate-y-1 flex items-center justify-center gap-2 text-lg">
            <Camera className="h-5 w-5" /> Report an Issue
          </Link>
          <Link to="/map" className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:border-brand-600 text-slate-700 dark:text-slate-200 font-bold py-3 px-8 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 text-lg">
            <Map className="h-5 w-5" /> View Live Map
          </Link>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-8 max-w-5xl w-full">
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col items-center text-center">
          <div className="bg-brand-100 p-3 rounded-full mb-4">
            <Zap className="h-6 w-6 text-brand-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 mb-2">AI-Powered Analysis</h3>
          <p className="text-slate-600 dark:text-slate-300">Google Gemini Model instantly categorizes and scores the severity of your reported issues.</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col items-center text-center">
          <div className="bg-amber-100 p-3 rounded-full mb-4">
            <ShieldAlert className="h-6 w-6 text-amber-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 mb-2">Community Verified</h3>
          <p className="text-slate-600 dark:text-slate-300">Citizens upvote issues. Verified issues are escalated automatically to authorities.</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col items-center text-center">
          <div className="bg-blue-100 p-3 rounded-full mb-4">
            <Map className="h-6 w-6 text-blue-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 mb-2">Live Heatmaps</h3>
          <p className="text-slate-600 dark:text-slate-300">Track the status of all civic issues in your city in real-time on our interactive map.</p>
        </div>
      </div>

      {/* How it Works Section */}
      <div className="mt-24 max-w-5xl w-full">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-50 mb-4">How ZilaFix<span className="text-brand-600 dark:text-brand-400">.AI</span> Works</h2>
          <p className="text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">A seamless, AI-powered pipeline from the streets to the authorities.</p>
        </div>
        
        <div className="grid md:grid-cols-4 gap-6 relative">
          {/* Connecting line for desktop */}
          <div className="hidden md:block absolute top-1/2 left-0 w-full h-1 bg-slate-200 dark:bg-slate-700 -z-10 -translate-y-1/2 rounded-full"></div>
          
          {[
            { step: '1', title: 'Snap a Photo', desc: 'Take a clear picture of the civic issue.', icon: <Camera className="w-6 h-6 text-brand-600" /> },
            { step: '2', title: 'AI Analysis', desc: 'Gemini instantly scores severity & categorizes.', icon: <Zap className="w-6 h-6 text-brand-600" /> },
            { step: '3', title: 'Community Verify', desc: 'Citizens upvote the issue on the live map.', icon: <CheckCircle className="w-6 h-6 text-brand-600" /> },
            { step: '4', title: 'City Fixes It', desc: 'Authorities triage and resolve the problem.', icon: <ShieldAlert className="w-6 h-6 text-brand-600" /> }
          ].map((s) => (
            <div key={s.step} className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col items-center text-center relative">
              <div className="w-12 h-12 bg-brand-50 dark:bg-slate-700 rounded-full flex items-center justify-center mb-4 border-4 border-white dark:border-slate-800">
                {s.icon}
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 mb-2">Step {s.step}</h3>
              <p className="font-semibold text-brand-600 dark:text-brand-400 mb-2">{s.title}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* WhatsApp Section */}
      <div className="mt-24 mb-12 max-w-5xl w-full bg-gradient-to-r from-green-500 to-emerald-600 rounded-3xl p-8 sm:p-12 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between">
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/20 rounded-full blur-3xl"></div>
        
        <div className="z-10 mb-8 md:mb-0 md:pr-8 text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-3 mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-9 h-9 text-white">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51h-.57c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            <h2 className="text-3xl font-extrabold">Report via WhatsApp</h2>
          </div>
          <p className="text-green-50 text-lg mb-6 max-w-md">
            No app download required! Just save our number and send a photo with your location directly on WhatsApp. Our AI handles the rest automatically.
          </p>
          <a href="https://wa.me/14155238886?text=join%20phrase-zero" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 bg-white text-green-600 hover:bg-green-50 font-bold py-3 px-8 rounded-full shadow-lg transition-transform hover:-translate-y-1 text-sm sm:text-base">
            <Smartphone className="w-5 h-5" /> Message ZilaFix Bot
          </a>
        </div>
        
        <div className="z-10 bg-white/10 p-6 rounded-2xl backdrop-blur-sm border border-white/20 w-full md:w-max text-sm shadow-inner">
          <p className="font-bold mb-4 flex items-center gap-2 text-base"><CheckCircle className="w-5 h-5 text-green-200"/> Try it right now:</p>
          <ul className="space-y-4 opacity-95 font-medium">
            <li className="flex items-center gap-3"><span className="bg-white/20 rounded-full w-6 h-6 flex items-center justify-center shrink-0 text-xs font-bold border border-white/30">1</span> Save our ZilaFix Bot number</li>
            <li className="flex items-center gap-3"><span className="bg-white/20 rounded-full w-6 h-6 flex items-center justify-center shrink-0 text-xs font-bold border border-white/30">2</span> Send "join phrase-zero" to connect</li>
            <li className="flex items-center gap-3"><span className="bg-white/20 rounded-full w-6 h-6 flex items-center justify-center shrink-0 text-xs font-bold border border-white/30">3</span> Send a picture of the issue</li>
            <li className="flex items-center gap-3"><span className="bg-white/20 rounded-full w-6 h-6 flex items-center justify-center shrink-0 text-xs font-bold border border-white/30">4</span> Send your current location pin</li>
            <li className="flex items-center gap-3"><span className="bg-white/20 rounded-full w-6 h-6 flex items-center justify-center shrink-0 text-xs font-bold border border-white/30">5</span> View it instantly on our live map!</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default Landing;

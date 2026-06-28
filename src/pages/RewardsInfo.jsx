import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Gift, Trophy, Star, ShieldCheck, Zap, Camera } from 'lucide-react';

const RewardsInfo = () => {
  const navigate = useNavigate();

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in pb-12">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button 
          onClick={() => navigate(-1)}
          className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-500 dark:text-slate-400"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
          <Gift className="w-8 h-8 text-brand-500" />
          ZilaFix.AI Rewards Program
        </h1>
      </div>

      {/* Hero Section */}
      <div className="bg-gradient-to-br from-brand-600 via-teal-500 to-emerald-600 rounded-3xl p-8 sm:p-12 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
        <div className="relative z-10">
          <h2 className="text-4xl font-extrabold mb-4 drop-shadow-md leading-tight">Fix the City.<br/>Earn Real Rewards.</h2>
          <p className="text-lg text-emerald-50 max-w-xl leading-relaxed mb-8 font-medium">
            Every valid issue you report makes your neighborhood safer and cleaner. To thank you for your civic duty, ZilaFix.AI partners with local businesses and municipalities to offer exclusive monthly rewards!
          </p>
          <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-md border border-white/30 px-5 py-3 rounded-2xl font-bold shadow-lg text-lg">
            <Trophy className="w-6 h-6 text-yellow-300 drop-shadow-sm" /> Win prizes at the end of the month
          </div>
        </div>
      </div>

      {/* How it works */}
      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 hover:shadow-md transition-shadow">
          <div className="w-14 h-14 bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
            <Camera className="w-7 h-7" />
          </div>
          <h3 className="font-bold text-xl mb-3 text-slate-900 dark:text-white">1. Capture Issues</h3>
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Snap a photo of potholes, broken lights, or waste. Our Vision AI verifies it instantly.</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 hover:shadow-md transition-shadow">
          <div className="w-14 h-14 bg-brand-100 text-brand-600 dark:bg-brand-900/30 dark:text-brand-400 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
            <Star className="w-7 h-7" />
          </div>
          <h3 className="font-bold text-xl mb-3 text-slate-900 dark:text-white">2. Accumulate Points</h3>
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Get <strong className="text-brand-600 dark:text-brand-400">+50 points</strong> for every valid report. See your rank climb on the community leaderboard!</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 hover:shadow-md transition-shadow">
          <div className="w-14 h-14 bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
            <Gift className="w-7 h-7" />
          </div>
          <h3 className="font-bold text-xl mb-3 text-slate-900 dark:text-white">3. Claim Rewards</h3>
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Rank <strong className="text-amber-600 dark:text-amber-500">1st Place</strong> at the end of the month to unlock an exclusive reward package from our sponsors.</p>
        </div>
      </div>

      {/* Leaderboard Rules */}
      <div className="bg-slate-50 dark:bg-slate-800/50 rounded-3xl p-8 sm:p-10 border border-slate-200 dark:border-slate-700 mt-12">
        <h2 className="text-2xl font-bold mb-8 text-slate-900 dark:text-white flex items-center gap-3">
          <ShieldCheck className="w-7 h-7 text-brand-500" />
          Terms & Conditions
        </h2>
        <div className="grid sm:grid-cols-2 gap-8">
          <div className="flex items-start gap-4">
            <div className="bg-amber-100 dark:bg-amber-900/30 p-2 rounded-lg shrink-0 mt-0.5">
               <Zap className="w-5 h-5 text-amber-600 dark:text-amber-500" />
            </div>
            <div>
               <h4 className="font-bold text-slate-900 dark:text-slate-100 mb-2">Quality over Quantity</h4>
               <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">Points are only awarded for issues successfully verified by our AI. Spam, selfies, or invalid photos will be flagged and may result in account penalties.</p>
            </div>
          </div>
          
          <div className="flex items-start gap-4">
            <div className="bg-amber-100 dark:bg-amber-900/30 p-2 rounded-lg shrink-0 mt-0.5">
               <Zap className="w-5 h-5 text-amber-600 dark:text-amber-500" />
            </div>
            <div>
               <h4 className="font-bold text-slate-900 dark:text-slate-100 mb-2">Monthly Reset</h4>
               <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">The leaderboard resets at 11:59 PM on the last day of every month. The user with the highest points at that exact moment is declared the winner.</p>
            </div>
          </div>
          
          <div className="flex items-start gap-4">
            <div className="bg-amber-100 dark:bg-amber-900/30 p-2 rounded-lg shrink-0 mt-0.5">
               <Zap className="w-5 h-5 text-amber-600 dark:text-amber-500" />
            </div>
            <div>
               <h4 className="font-bold text-slate-900 dark:text-slate-100 mb-2">Reward Distribution</h4>
               <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">The monthly winner will be contacted via their registered email address within 3 business days to claim their prize (e.g., shopping vouchers, municipal tax discounts, or sponsor gifts).</p>
            </div>
          </div>
          
          <div className="flex items-start gap-4">
            <div className="bg-amber-100 dark:bg-amber-900/30 p-2 rounded-lg shrink-0 mt-0.5">
               <Zap className="w-5 h-5 text-amber-600 dark:text-amber-500" />
            </div>
            <div>
               <h4 className="font-bold text-slate-900 dark:text-slate-100 mb-2">Platform Integrity</h4>
               <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">Users caught attempting to spoof GPS locations or uploading duplicate images of the same issue from the same angle will be disqualified from the monthly prize.</p>
            </div>
          </div>
        </div>
      </div>
      
      <div className="text-center mt-12 pb-8">
        <button onClick={() => navigate('/report')} className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-brand-600 dark:hover:bg-brand-500 hover:text-white font-bold text-lg py-4 px-12 rounded-full shadow-lg hover:shadow-xl transition-all hover:-translate-y-1">
          Start Reporting Now
        </button>
      </div>
    </div>
  );
};

export default RewardsInfo;

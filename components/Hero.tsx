
import React from 'react';
import { useConfig } from '../contexts/ConfigContext';

export const Hero: React.FC<{ onSearchClick: () => void }> = ({ onSearchClick }) => {
  const { config } = useConfig();

  // Split title for styling if it contains "Modern Living", else show full title
  const renderTitle = () => {
    const fullTitle = config.heroTitle || "Discover Modern Living";
    const highlightPhrase = "Modern Living";
    
    if (fullTitle.includes(highlightPhrase)) {
        const parts = fullTitle.split(highlightPhrase);
        return (
            <>
                {parts[0]} <span className="text-transparent bg-clip-text bg-brand-gradient">{highlightPhrase}</span> {parts[1]}<br />
                with {config.companyName}
            </>
        );
    }
    return (
        <>
            {fullTitle}<br />
            with {config.companyName}
        </>
    );
  };

  return (
    <div className="relative overflow-hidden bg-slate-950 text-white rounded-b-[3rem] shadow-2xl mb-8">
      {/* Background Gradient Orbs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-brand-primary opacity-20 rounded-full blur-[100px] animate-pulse-slow"></div>
        <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-brand-accent opacity-20 rounded-full blur-[100px] animate-pulse-slow delay-100"></div>
        <div className="absolute top-[30%] left-[40%] w-[400px] h-[400px] bg-white opacity-5 rounded-full blur-[100px]"></div>
      </div>

      <div className="relative max-w-[1400px] mx-auto px-6 py-20 lg:py-28 flex flex-col items-center text-center z-10">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm mb-8 animate-fade-in">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs font-bold uppercase tracking-widest text-slate-300">New Communities Live</span>
        </div>

        <h1 className="text-5xl md:text-7xl font-bold font-serif tracking-tight leading-[1.1] mb-6 animate-slide-up">
          {renderTitle()}
        </h1>
        
        <p className="text-lg md:text-xl text-slate-400 max-w-2xl mb-10 leading-relaxed animate-slide-up delay-100">
          {config.heroSubtitle || "Exclusive access to the finest new construction homes. Browse inventory, view floor plans, and book your private tour today."}
        </p>

        <div className="w-full max-w-xl bg-white/5 backdrop-blur-md border border-white/10 p-2 rounded-2xl flex items-center gap-2 animate-scale-in delay-200 shadow-2xl">
            <div className="flex-1 px-4 flex items-center gap-3">
                <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                <input 
                    type="text" 
                    placeholder="Search by community, model, or price..." 
                    className="w-full bg-transparent border-none outline-none text-white placeholder-slate-500 h-10"
                    onFocus={onSearchClick}
                />
            </div>
            <button 
                onClick={onSearchClick}
                className="bg-white text-slate-950 px-8 py-3 rounded-xl font-bold hover:bg-slate-100 transition-colors"
            >
                Search
            </button>
        </div>

        {/* Floating Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-12 mt-16 border-t border-white/10 pt-12 w-full max-w-4xl animate-fade-in delay-300">
            <div>
                <p className="text-3xl font-bold font-serif text-white">142</p>
                <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold mt-1">Homes Available</p>
            </div>
            <div>
                <p className="text-3xl font-bold font-serif text-white">11</p>
                <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold mt-1">Communities</p>
            </div>
            <div>
                <p className="text-3xl font-bold font-serif text-white">24/7</p>
                <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold mt-1">Live Updates</p>
            </div>
            <div>
                <p className="text-3xl font-bold font-serif text-white">5.0</p>
                <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold mt-1">Agent Rating</p>
            </div>
        </div>
      </div>
    </div>
  );
};

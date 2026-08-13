import React, { useState } from 'react';
import { useConfig } from '../contexts/ConfigContext';

export const AgentCard: React.FC = () => {
  const { config } = useConfig();
  const agent = config.agent;
  const terms = config.terms;
  const imageUrl = agent.imageUrl || '../../assets/User.jpg';
  const bannerLogoUrl = agent.companyBanner || config.logoUrl;
  const [isFlipped, setIsFlipped] = useState(false);

  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setIsFlipped((flipped) => !flipped);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isFlipped}
      aria-label={isFlipped ? 'Show agent profile card' : 'Show essential information and terms'}
      title={isFlipped ? 'Click to return to the agent profile card' : 'Click to view Essential Info and Terms & Conditions'}
      onClick={() => setIsFlipped((flipped) => !flipped)}
      onKeyDown={handleCardKeyDown}
      className="relative group cursor-pointer bg-white dark:bg-slate-900 rounded-[2rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-slate-800 overflow-hidden transition-all duration-500 hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-brand-primary/20"
    >
      {!isFlipped ? (
        <>
          {/* Decorative Header Background */}
          <div className="absolute top-0 left-0 w-full h-36 overflow-hidden">
            {bannerLogoUrl && (
                <div className="bg-slate-500/80 p-10 dark:bg-transparent centered">
                  <img
                    src={bannerLogoUrl}
                    alt={`${agent.company} banner logo`}
                    className="max-h-full max-w-full object-contain pointer-events-none select-none"
                  />
              </div>
            )}

            <svg
              className="absolute top-0 right-0 w-64 h-64 text-white/10 translate-x-1/3 -translate-y-1/3"
              viewBox="0 0 100 100"
              fill="currentColor"
            >
              <circle cx="50" cy="50" r="50" />
            </svg>
          </div>

          <div className="relative z-10 px-6 pt-6 pb-8 flex flex-col items-center">
            {/* Profile Image with Unique Shape */}
            <div className="relative mt-32 mb-6">
              <div className="w-32 h-32 rounded-3xl rotate-3 overflow-hidden border-4 border-white dark:border-slate-800 shadow-[0_20px_40px_-10px_rgba(0,0,0,0.45)] bg-slate-200">
                <img
                  src={imageUrl}
                  alt={agent.name}
                  className="w-full h-full object-cover scale-110 transition-transform duration-700 group-hover:scale-100"
                />
              </div>

              <div className="absolute -bottom-4 -right-4 bg-white dark:bg-slate-800 p-1.5 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700">
                <div className="bg-brand-primary text-white px-3 py-1 rounded-xl flex items-center gap-1.5 shadow-sm">
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9.049 2.927c0.3 -0.921 1.603 -0.921 1.603 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3 .921 -.755 1.688 -1.54 1.118l-2.8 -2.034a1 1 0 00 -1.175 0l-2.8 2.034c-.784 .57 -1.838 -.197 -1.539 -1.118l1.07 -3.292a1 1 0 00 -.364 -1.118L2.98 8.72c-.783 -.57 -.38 -1.81 .588 -1.81h3.461a1 1 0 00 .951 -.69l1.07 -3.292z" />
                  </svg>
                  <span className="text-[10px] font-bold uppercase tracking-wider">Verified</span>
                </div>
              </div>
            </div>

            {/* Name & Title */}
            <div className="text-center w-full">
              <h2 className="text-2xl font-bold font-serif text-slate-900 dark:text-white tracking-tight">{agent.name}</h2>
              <div className="items-center justify-center gap-2 mt-2 mb-4">
                <p className="font-bold text-xs uppercase tracking-widest text-brand-primary mt-1">{agent.title}</p>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-center gap-2 dark:text-slate-400 text-sm bg-slate-50 dark:bg-slate-800/50 py-2 px-4 rounded-full inline-flex mx-auto border border-white dark:border-slate-800">
                  <svg className="w-4 h-4 text-brand-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                  <span className="font-medium">{agent.company}</span>
                </div>
                <div className="flex items-center justify-center gap-2 dark:text-slate-400 text-sm py-2 px-4 rounded-full inline-flex mx-auto border-slate-100 dark:border-slate-800">
                    <svg className="w-4 h-4 text-brand-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    <span className="font-medium">{agent.location}</span>
                </div>
                {agent.licenseNumber && (
                  <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mt-1">
                    LIC # {agent.licenseNumber}
                  </div>
                )}
              </div>
            </div>



             {/*Action Grid*/}
            <div className="grid grid-cols-2 mt-2">
              <a
                href={`tel:${agent.phone}`}
                onClick={(event) => event.stopPropagation()}
                className="group/btn flex flex-col items-center justify-center p-2 rounded-2xl bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-brand-accent dark:hover:border-brand-accent/50 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-300"
              >
                <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 group-hover/btn:bg-brand-accent group-hover/btn:text-white flex items-center justify-center transition-colors mb-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white">Call Now</span>
                <span className="text-[10px] text-slate-400 mt-0.5">{agent.phone}</span>
              </a>

              <a
                href={`mailto:${agent.email}`}
                onClick={(event) => event.stopPropagation()}
                className="group/btn flex flex-col items-center justify-center p-4 rounded-2xl bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-brand-primary dark:hover:border-brand-primary/50 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-300"
              >
                <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 group-hover/btn:bg-brand-primary group-hover/btn:text-white flex items-center justify-center transition-colors mb-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white">Email</span>
              </a>
            </div>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20">
              Click card for more info
            </div>

          </div>

        </>
      ) : (
        <div className="p-6 sm:p-8">
          <div className="mb-6 rounded-3xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center gap-4">
              <img src={imageUrl} alt={agent.name} className="h-16 w-16 rounded-2xl object-cover ring-4 ring-white dark:ring-slate-900" />
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-brand-primary">Agent Profile</p>
                <h2 className="truncate text-xl font-bold font-serif text-slate-900 dark:text-white">{agent.name}</h2>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{agent.title} • {agent.company}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 mb-6">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <div>
              <h3 className="text-lg font-serif font-bold text-slate-900 dark:text-white leading-none">Essential Info</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 uppercase tracking-wide font-medium">Terms & Conditions</p>
            </div>
          </div>

          <div className="space-y-4">
            {terms.map((term, index) => (
              <div key={index} className="flex gap-4 group">
                <div className="flex-shrink-0 mt-0.5">
                  <div className="w-5 h-5 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center group-hover:border-emerald-500 transition-colors bg-slate-50 dark:bg-slate-800">
                    <svg className="w-2.5 h-2.5 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                  </div>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                  {term}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700/50">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                Disclaimer
              </p>

              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-500 dark:text-slate-400 italic leading-relaxed">
                <li>This dashboard is not intended to solicit business from clients currently under contract with another licensed real estate professional.</li>
                <li>Pricing, possession timelines and property specifications are subject to change and should be independently verified with a licensed real estate professional.</li>
                <li>Analytics reflect listing activity from the previous 90 days sourced from Paragon RAE and are updated periodically.</li>
              </ul>
            </div>
          </div>

          <div className="mt-6 text-center text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">
            Click to return to profile
          </div>
        </div>
      )}
    </div>
  );
};

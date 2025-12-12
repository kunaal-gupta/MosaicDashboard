
import React from 'react';
import { useConfig } from '../contexts/ConfigContext';
import { User } from '../types';

interface AgentCardProps {
    user?: User | null;
}

export const AgentCard: React.FC<AgentCardProps> = ({ user }) => {
  const { config } = useConfig();
  
  // Determine display profile
  // If user is a professional (Agent, Builder, SuperAdmin), show their profile
  // Otherwise (Client or no user), show the brand default agent
  const isProfessional = user && ['SuperAdmin', 'Agent', 'Builder'].includes(user.role);
  
  const agent = isProfessional && user ? {
      name: user.name,
      title: user.professionalRole || user.role,
      brokerage: user.brokerageName || user.company || config.companyName,
      location: user.location || 'Edmonton, AB',
      phone: user.phone || 'N/A',
      email: user.email,
      // Use user photo or a specific generic placeholder for users without photos, 
      // falling back to config agent image only if it's the default view
      imageUrl: user.profilePhoto || "https://images.unsplash.com/photo-1560250097-0b93528c311a?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80"
  } : config.agent;

  return (
    <div className="relative group bg-white dark:bg-slate-900 rounded-[2rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-slate-800 overflow-hidden transition-all duration-500 hover:-translate-y-1">
      {/* Decorative Header Background */}
      <div className="absolute top-0 left-0 w-full h-36 bg-slate-900 dark:bg-slate-950 overflow-hidden">
        <div className="absolute inset-0 bg-brand-gradient opacity-80"></div>
        {/* Abstract Pattern */}
        <svg className="absolute top-0 right-0 text-white/10 w-64 h-64 transform translate-x-1/2 -translate-y-1/2" fill="currentColor" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="50" />
        </svg>
      </div>

      <div className="relative z-10 px-6 pt-6 pb-8 flex flex-col items-center">
        {/* Profile Image with Unique Shape */}
        <div className="relative mt-8 mb-6">
          <div className="w-32 h-32 rounded-3xl rotate-3 overflow-hidden border-4 border-white dark:border-slate-800 shadow-2xl transition-transform duration-500 group-hover:rotate-0 bg-slate-200">
            <img 
              src={agent.imageUrl} 
              alt={agent.name} 
              className="w-full h-full object-cover scale-110 transition-transform duration-700 group-hover:scale-100"
            />
          </div>
          {/* Verification / Top Agent Badge */}
          <div className="absolute -bottom-4 -right-4 bg-white dark:bg-slate-800 p-1.5 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700">
             <div className="bg-brand-primary text-white px-3 py-1 rounded-xl flex items-center gap-1.5 shadow-sm">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
                <span className="text-[10px] font-bold uppercase tracking-wider">Verified</span>
             </div>
          </div>
        </div>
        
        {/* Name & Title */}
        <div className="text-center w-full">
            <h2 className="text-2xl font-bold font-serif text-slate-900 dark:text-white tracking-tight">{agent.name}</h2>
            <div className="flex items-center justify-center gap-2 mt-2 mb-4">
                <span className="h-px w-8 bg-slate-200 dark:bg-slate-700"></span>
                <p className="font-bold text-xs uppercase tracking-widest text-brand-primary mt-1 text-center">{agent.title}</p>
                <span className="h-px w-8 bg-slate-200 dark:bg-slate-700"></span>
            </div>
            
            <div className="flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400 text-sm bg-slate-50 dark:bg-slate-800/50 py-2 px-4 rounded-full inline-flex mx-auto border border-slate-100 dark:border-slate-800">
                <svg className="w-4 h-4 text-brand-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                <span className="font-medium">{agent.brokerage}</span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span>{agent.location}</span>
            </div>
        </div>

        {/* Action Grid */}
        <div className="grid grid-cols-2 gap-3 w-full mt-8">
          <a 
            href={`tel:${agent.phone}`}
            className="group/btn flex flex-col items-center justify-center p-4 rounded-2xl bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 hover:border-brand-accent dark:hover:border-brand-accent/50 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-300"
          >
            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 group-hover/btn:bg-brand-accent group-hover/btn:text-white flex items-center justify-center transition-colors mb-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
            </div>
            <span className="text-xs font-bold text-slate-900 dark:text-white">Call Now</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">{agent.phone}</span>
          </a>

          <a 
            href={`mailto:${agent.email}`}
            className="group/btn flex flex-col items-center justify-center p-4 rounded-2xl bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 hover:border-brand-accent dark:hover:border-brand-accent/50 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-300"
          >
            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 group-hover/btn:bg-brand-accent group-hover/btn:text-white flex items-center justify-center transition-colors mb-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
            </div>
            <span className="text-xs font-bold text-slate-900 dark:text-white">Email</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">Send Message</span>
          </a>
        </div>
      </div>
    </div>
  );
};

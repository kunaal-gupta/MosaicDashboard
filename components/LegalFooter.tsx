import { AnalyticsConsent } from "./AnalyticsConsent";
import React, { useMemo, useState } from 'react';

interface LegalFooterProps {
  isDarkMode: boolean;
}

export const LegalFooter: React.FC<LegalFooterProps> = ({ isDarkMode }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'PRIVACY' | 'TERMS'>('TERMS');

  const lastUpdated = useMemo(
    () => new Date().toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }),
    []
  );

  const openLegal = (tab: 'PRIVACY' | 'TERMS') => {
    setActiveTab(tab);
    setIsOpen(true);
  };

  return (
    <>
      <footer className="always-dark-footer border-t border-slate-800 bg-slate-950/95 text-slate-300 backdrop-blur-md shadow-[0_-18px_40px_rgba(15,23,42,0.18)]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} RadarRE (radarre.tech). All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <AnalyticsConsent/>
            <button
              onClick={() => openLegal('PRIVACY')}
              className="text-slate-300 hover:text-sky-300 font-semibold"
            >
              Privacy Policy
            </button>
            <button
              onClick={() => openLegal('TERMS')}
              className="text-slate-300 hover:text-sky-300 font-semibold"
            >
              Terms & Conditions
            </button>
          </div>
        </div>
      </footer>

      {isOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm p-4 sm:p-6 overflow-y-auto">
          <div className="max-w-4xl mx-auto rounded-2xl border border-slate-700 bg-slate-900 text-slate-200 shadow-2xl">
            <div className="sticky top-0 z-10 px-5 py-4 border-b border-slate-700/70 flex items-center justify-between gap-3 bg-inherit rounded-t-2xl">
              <div>
                <h2 className="text-lg sm:text-xl font-bold">Legal, Privacy & Platform Terms</h2>
                <p className="text-xs opacity-80">RadarRE (radarre.tech) • Last Updated: {lastUpdated}</p>
              </div>
              <button onClick={() => setIsOpen(false)} className="text-sm font-bold px-3 py-1.5 rounded-lg bg-slate-700 text-white hover:bg-slate-600">
                Close
              </button>
            </div>

            <div className="px-5 pt-4">
              <div className="inline-flex rounded-xl p-1 bg-slate-800">
                <button
                  onClick={() => setActiveTab('TERMS')}
                  className={`px-4 py-2 rounded-lg text-sm font-bold ${activeTab === 'TERMS' ? 'bg-slate-700 text-white' : 'text-slate-300'}`}
                >
                  Terms
                </button>
                <button
                  onClick={() => setActiveTab('PRIVACY')}
                  className={`px-4 py-2 rounded-lg text-sm font-bold ${activeTab === 'PRIVACY' ? 'bg-slate-700 text-white' : 'text-slate-300'}`}
                >
                  Privacy
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5 text-sm leading-relaxed">
              {activeTab === 'TERMS' ? (
                <>
                {/*  <section><h3 className="font-bold">1. Platform Purpose</h3><p>RadarRE is a real estate inventory and analytics platform intended for use by licensed real estate professionals and affiliated organizations. The platform is provided for informational and analytical purposes only. RadarRE does not provide legal, financial, investment, or brokerage advice.</p></section>*/}
                {/*  <section><h3 className="font-bold">2. Inventory Data Notice</h3><p>Property pricing, possession dates, specifications, and related details are subject to change without notice. All property information must be independently verified with a licensed real estate professional prior to reliance. Displayed inventory may include builder-provided information and third-party sourced data. RadarRE does not guarantee the completeness, timeliness, or accuracy of inventory information.</p></section>*/}
                {/*  <section><h3 className="font-bold">3. Analytics & Market Data Notice</h3><p>Analytical dashboards reflect listing activity from the previous 90 days, where applicable. Certain data may be sourced from Paragon RAE or other MLS-related systems. Data is updated periodically and may be revised without notice. Historical data may not reflect current market conditions. Accuracy and completeness of analytical data are not guaranteed.</p></section>*/}
                {/*  <section><h3 className="font-bold">4. Errors & Omissions</h3><p>While reasonable efforts are made to maintain data accuracy, errors, delays, omissions, or discrepancies may occur. Users acknowledge that displayed information may contain inaccuracies. RadarRE assumes no responsibility for correcting third-party source errors.</p></section>*/}
                {/*  <section><h3 className="font-bold">5. Limitation of Liability</h3><p>RadarRE assumes no liability for financial decisions, transaction outcomes, or reliance upon displayed information. RadarRE shall not be liable for direct, indirect, incidental, consequential, or economic losses arising from use of the platform. The platform is provided on an “as is” and “as available” basis without warranties of any kind.</p></section>*/}
                {/*  <section><h3 className="font-bold">6. MLS & Third-Party Data Ownership</h3><p>MLS and Paragon RAE data remains the property of the respective MLS boards or data providers. RadarRE is not affiliated with, endorsed by, or sponsored by any MLS board unless expressly stated. Users are responsible for complying with applicable MLS data usage rules and brokerage regulations. Redistribution, reproduction, or unauthorized export of MLS-sourced data may be restricted.</p></section>*/}
                {/*  <section><h3 className="font-bold">7. No Solicitation</h3><p>This platform is not intended to solicit individuals currently under contract or exclusive agreement with another licensed real estate professional. Users are responsible for ensuring compliance with all regulatory and contractual obligations.</p></section>*/}
                {/*  <section><h3 className="font-bold">8. User Responsibilities</h3><p>Users agree to maintain confidentiality of login credentials; not misuse, scrape, redistribute, or commercially exploit platform data without authorization; comply with all applicable real estate regulatory requirements and licensing rules; and use the platform lawfully and ethically.</p></section>*/}
                {/*  <section><h3 className="font-bold">10. Third-Party Services</h3><p>RadarRE may use cloud hosting providers (e.g., AWS), mapping services (e.g., Google Maps API), MLS/Paragon data feeds, and analytics tools where applicable. Third-party providers may process limited technical information necessary to deliver their services.</p></section>*/}
                {/*  <section><h3 className="font-bold">12. Governing Law</h3><p>These terms are governed by the laws of the Province of Alberta and the applicable federal laws of Canada.</p></section>*/}
                </>
              ) : (
                <>
                <section><h3 className="font-bold">Anonymous site usage</h3><p>With your permission, Radar records optional guest usage using random browser/session IDs, page and home views, search-use counts, visible-tab time, device category and referring site domain. It does not record names, emails, raw IP addresses or search text for analytics. Account-linked browsers and Do Not Track requests are excluded. You can decline, withdraw consent, delete this browser's records or download them in Analytics preferences. Retention follows Radar's configured policy, shown in those preferences. Inquiry contact details remain separate from analytics.</p></section>
                {/*  <section><h3 className="font-bold">9. Privacy & Data Collection</h3><p>RadarRE may collect account information (name, email, company, role), login activity and usage metrics, and technical data such as IP address, browser type, and device information. Collected information is used to provide platform functionality, authenticate users, improve system performance, and maintain security. RadarRE does not sell personal information to third parties.</p></section>*/}
                {/*  <section><h3 className="font-bold">10. Third-Party Services</h3><p>RadarRE may use cloud providers, mapping APIs, MLS/Paragon feeds, and analytics providers. Third parties may process limited technical information needed to deliver those services.</p></section>*/}
                {/*  <section><h3 className="font-bold">11. Data Security & Retention</h3><p>RadarRE implements reasonable administrative, technical, and organizational safeguards. No system can guarantee absolute security. Data may be retained for operational, legal, or backup purposes.</p></section>*/}
                {/*  <section><h3 className="font-bold">13. Contact</h3><p>For legal or privacy inquiries, contact: <a href="mailto:privacy@radarre.tech" className="font-semibold underline">privacy@radarre.tech</a>.</p></section>*/}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

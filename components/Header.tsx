import React, { useState } from 'react';

export const Header: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <header className="bg-white shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0 flex items-center gap-2">
              <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center text-white font-bold">
                M
              </div>
              <span className="font-bold text-xl text-slate-800 tracking-tight">MOZAIC</span>
              <span className="hidden md:block text-sm text-slate-500 ml-2 uppercase tracking-wider border-l pl-2 border-slate-300">
                New Home Inventory
              </span>
            </div>
          </div>
          
          <div className="hidden md:flex items-center space-x-8">
            <nav className="flex gap-6 text-sm font-medium text-slate-600">
              <a href="#" className="text-emerald-600 hover:text-emerald-700">Home</a>
              <a href="#" className="hover:text-emerald-600 transition-colors">Inventory</a>
              <a href="#" className="hover:text-emerald-600 transition-colors">Communities</a>
              <a href="#" className="hover:text-emerald-600 transition-colors">Agents</a>
            </nav>
            <button className="bg-slate-900 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-slate-800 transition-colors">
              Contact Us
            </button>
          </div>

          <div className="-mr-2 flex items-center md:hidden">
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="bg-slate-100 inline-flex items-center justify-center p-2 rounded-md text-slate-500 hover:text-slate-700 hover:bg-slate-200 focus:outline-none"
            >
              <span className="sr-only">Open main menu</span>
              <svg className="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={isMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-white border-t border-slate-100">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            <a href="#" className="block px-3 py-2 rounded-md text-base font-medium text-emerald-700 bg-emerald-50">Home</a>
            <a href="#" className="block px-3 py-2 rounded-md text-base font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50">Inventory</a>
            <a href="#" className="block px-3 py-2 rounded-md text-base font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50">Contact</a>
          </div>
        </div>
      )}
    </header>
  );
};
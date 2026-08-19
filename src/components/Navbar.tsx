import React from 'react';
import { FileSpreadsheet, Settings, RefreshCw, History, HelpCircle, Download, Cloud, Activity } from 'lucide-react';

interface NavbarProps {
  activeTab: 'transaksi' | 'setting' | 'history';
  setActiveTab: (tab: 'transaksi' | 'setting' | 'history') => void;
  openGuideModal: () => void;
  isPwaInstallable: boolean;
  onInstallPwa: () => void;
  hasAppsScript: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  openGuideModal,
  isPwaInstallable,
  onInstallPwa,
  hasAppsScript,
}) => {
  return (
    <header className="bg-[#0F172A] text-white shrink-0 border-b-4 border-blue-600 sticky top-0 z-40 shadow-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Geometric Branding */}
          <div className="flex items-center space-x-3.5">
            <div className="w-10 h-10 bg-blue-600 rounded flex items-center justify-center shadow-lg shadow-blue-900/50 shrink-0">
              <FileSpreadsheet className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-base sm:text-lg font-black tracking-tight leading-none uppercase text-white">
                  TXT to CSV Converter
                </h1>
                <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-950 text-blue-300 border border-blue-800 tracking-wider">
                  PWA v1.0
                </span>
              </div>
              <p className="text-[10px] text-blue-300 font-mono tracking-widest mt-1 uppercase hidden sm:block">
                Attendance Log Formatter &bull; Geometric Precision
              </p>
            </div>
          </div>

          {/* Center/Right Nav Items */}
          <div className="flex items-center space-x-2 sm:space-x-4">
            
            {/* System Status indicator */}
            <div className="hidden lg:flex items-center space-x-2 bg-slate-800/80 px-3 py-1.5 rounded border border-slate-700/60 font-mono text-[10px]">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
              <span className="text-slate-300 font-bold tracking-widest uppercase">READY</span>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex items-center space-x-1 sm:space-x-1.5 bg-slate-900/90 p-1 rounded-lg border border-slate-800">
              <button
                id="tab-transaksi"
                onClick={() => setActiveTab('transaksi')}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-all ${
                  activeTab === 'transaksi'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-900/50'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${activeTab === 'transaksi' ? 'animate-spin-once' : ''}`} />
                <span>Transaksi</span>
              </button>

              <button
                id="tab-setting"
                onClick={() => setActiveTab('setting')}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-all relative ${
                  activeTab === 'setting'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-900/50'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Setting</span>
                {hasAppsScript && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 absolute top-1 right-1" title="Google Sheets Terhubung"></span>
                )}
              </button>

              <button
                id="tab-history"
                onClick={() => setActiveTab('history')}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-all ${
                  activeTab === 'history'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-900/50'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Riwayat</span>
              </button>
            </nav>

            {/* Apps Script Guide Button */}
            <button
              id="btn-guide-modal"
              onClick={openGuideModal}
              title="Panduan Google Apps Script"
              className="flex items-center space-x-1.5 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 rounded border border-slate-700 text-xs font-bold uppercase tracking-wider transition-colors"
            >
              <Cloud className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden md:inline">Docs</span>
            </button>

            {/* PWA Install Button */}
            {isPwaInstallable && (
              <button
                id="btn-install-pwa"
                onClick={onInstallPwa}
                className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider shadow-md transition-colors"
                title="Install aplikasi ini ke Desktop / HP"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Install</span>
              </button>
            )}

          </div>
        </div>
      </div>
    </header>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppSettings } from './types';
import { loadSettings, saveSettings } from './utils/storage';
import { Navbar } from './components/Navbar';
import { TransactionView } from './components/TransactionView';
import { SettingsView } from './components/SettingsView';
import { HistoryView } from './components/HistoryView';
import { AppsScriptGuideModal } from './components/AppsScriptGuideModal';
import { PWAInstallBanner } from './components/PWAInstallBanner';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'transaksi' | 'setting' | 'history'>('transaksi');
  const [settings, setSettings] = useState<AppSettings>(loadSettings());
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  // PWA install prompt handling
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isPwaInstallable, setIsPwaInstallable] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(true);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsPwaInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) {
      alert('To install on your device, open your browser menu and choose "Install App" or "Add to Home Screen".');
      return;
    }
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setIsPwaInstallable(false);
    }
    setDeferredPrompt(null);
  };

  const handleSaveSettings = (newSettings: AppSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#1E293B] flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* PWA Install Notification */}
      <PWAInstallBanner
        isInstallable={isPwaInstallable}
        onInstall={handleInstallPwa}
        onDismiss={() => setShowInstallBanner(false)}
        showBanner={showInstallBanner}
      />

      {/* Geometric Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        openGuideModal={() => setIsGuideOpen(true)}
        isPwaInstallable={isPwaInstallable}
        onInstallPwa={handleInstallPwa}
        hasAppsScript={Boolean(settings.appsScriptUrl)}
      />

      {/* Primary Workspace Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'transaksi' && (
          <TransactionView
            settings={settings}
            onNavigateToSettings={() => setActiveTab('setting')}
            openGuideModal={() => setIsGuideOpen(true)}
          />
        )}

        {activeTab === 'setting' && (
          <SettingsView
            settings={settings}
            onSaveSettings={handleSaveSettings}
            openGuideModal={() => setIsGuideOpen(true)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            settings={settings}
            openGuideModal={() => setIsGuideOpen(true)}
          />
        )}
      </main>

      {/* Geometric Balance System Metrics Footer */}
      <footer className="h-10 bg-white border-t border-slate-200 px-4 sm:px-8 flex items-center justify-between shrink-0 font-mono text-[10px] text-slate-500">
        <div className="flex items-center space-x-3 sm:space-x-4">
          <span className="font-bold text-slate-700 uppercase tracking-wider">System Metrics</span>
          <div className="h-3 w-px bg-slate-300"></div>
          <span className="hidden sm:inline text-slate-500">ENGINE: PARSER_V1.0</span>
          <span className="text-emerald-600 font-bold">CLIENT SANDBOX: ACTIVE</span>
        </div>
        <div className="flex items-center space-x-3 text-slate-400">
          <button
            onClick={() => setIsGuideOpen(true)}
            className="hover:text-blue-600 font-bold uppercase transition-colors"
          >
            Docs
          </button>
          <span>&bull;</span>
          <span>Geometric Balance Architecture</span>
        </div>
      </footer>

      {/* Google Apps Script Integration Modal */}
      <AppsScriptGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
}

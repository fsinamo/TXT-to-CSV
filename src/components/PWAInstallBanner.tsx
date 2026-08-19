import React from 'react';
import { Download, X } from 'lucide-react';

interface PWAInstallBannerProps {
  isInstallable: boolean;
  onInstall: () => void;
  onDismiss: () => void;
  showBanner: boolean;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({
  isInstallable,
  onInstall,
  onDismiss,
  showBanner,
}) => {
  if (!isInstallable || !showBanner) return null;

  return (
    <div className="bg-[#0F172A] text-white px-4 py-2.5 border-b border-blue-900 shadow-md">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-3">
          <div className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center text-white shrink-0 font-bold">
            <Download className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="font-bold text-slate-100 flex items-center space-x-1.5 uppercase tracking-wider text-[11px]">
              <span>Install Progressive Web Application (PWA)</span>
            </p>
            <p className="text-slate-400 text-[10px] font-mono">
              Offline-enabled sandbox &bull; Instant standalone execution on Desktop &amp; Mobile
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={onInstall}
            className="flex items-center space-x-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white font-bold uppercase tracking-wider text-[10px] rounded transition-all shadow-xs cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>Install PWA</span>
          </button>
          <button
            onClick={onDismiss}
            className="p-1 text-slate-400 hover:text-white rounded transition-colors"
            title="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

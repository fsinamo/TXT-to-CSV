import React, { useState } from 'react';
import { X, Copy, Check, ExternalLink, Code2, ShieldAlert, Sparkles, Database } from 'lucide-react';
import { APPS_SCRIPT_TEMPLATE } from '../utils/googleSheets';

interface AppsScriptGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AppsScriptGuideModal: React.FC<AppsScriptGuideModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border-4 border-slate-900 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between border-b-2 border-blue-600">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded bg-blue-600 text-white flex items-center justify-center font-bold">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-black uppercase tracking-[0.2em] text-white">
                Google Apps Script Integration Manual
              </h2>
              <p className="text-[10px] text-blue-300 font-mono">
                Sheets webhook deployment guide &amp; script template
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-700 font-sans">
          
          {/* Steps */}
          <div className="bg-slate-50 border border-slate-200 rounded p-4 space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-900 flex items-center space-x-2">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Deployment Execution Steps:</span>
            </h3>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-700 font-mono text-[11px] leading-relaxed">
              <li>
                Create a new Google Spreadsheet at{' '}
                <a
                  href="https://sheets.new"
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-blue-600 underline inline-flex items-center hover:text-blue-800"
                >
                  <span>sheets.new</span>
                  <ExternalLink className="w-3 h-3 ml-0.5" />
                </a>
              </li>
              <li>Navigate to <span className="font-bold text-slate-900">Extensions &gt; Apps Script</span> in the menu.</li>
              <li>Clear any existing boilerplate and paste the Code.gs script provided below.</li>
              <li>Click <span className="font-bold text-blue-600">Deploy &gt; New deployment</span>.</li>
              <li>Select deployment type: <span className="font-bold text-slate-900">Web app</span>.</li>
              <li>Set Description: <span className="bg-slate-200 px-1 py-0.5 rounded">Attendance Sync</span>.</li>
              <li>Set <span className="font-bold">Execute as</span>: <span className="font-bold text-slate-900">Me (your Google account)</span>.</li>
              <li>
                Set <span className="font-bold text-rose-600">Who has access</span>: <span className="font-black text-rose-600 uppercase underline">Anyone</span>.
              </li>
              <li>Authorize permissions, then copy the resulting <span className="font-bold">Web app URL</span>.</li>
              <li>Paste the URL into <span className="font-bold text-slate-900">Setting</span> in this application.</li>
            </ol>
          </div>

          {/* Code block with copy button */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                Code.gs Template
              </span>
              <button
                onClick={handleCopy}
                className={`flex items-center space-x-1.5 px-3 py-1 rounded text-xs font-bold uppercase tracking-wider transition-all ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied to Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Code.gs</span>
                  </>
                )}
              </button>
            </div>
            <div className="relative">
              <pre className="bg-[#0F172A] text-slate-100 p-4 rounded text-xs font-mono overflow-x-auto max-h-64 leading-relaxed border border-slate-800 selection:bg-blue-600 selection:text-white">
                <code>{APPS_SCRIPT_TEMPLATE}</code>
              </pre>
            </div>
          </div>

          {/* Security & Sheet Note */}
          <div className="border border-slate-200 rounded p-3.5 bg-blue-50/60 text-xs text-slate-700 flex items-start space-x-2.5">
            <ShieldAlert className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold uppercase tracking-wider text-slate-800 text-[10px]">Automated Sheet Structure</p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                The script will automatically create a sheet named <span className="font-mono font-bold text-blue-700">DataAbsensi</span> with standard headers and format strings safely.
              </p>
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-100 flex items-center justify-between">
          <span className="text-[10px] font-mono text-slate-500 uppercase">
            PWA Geometric Balance Integration Manual
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 text-white text-xs font-bold uppercase tracking-wider rounded hover:bg-slate-900 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

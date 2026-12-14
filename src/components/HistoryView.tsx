import React, { useState } from 'react';
import { ConversionHistoryItem, AppSettings } from '../types';
import { loadHistory, clearHistory, updateHistoryItem } from '../utils/storage';
import { syncToGoogleAppsScript } from '../utils/googleSheets';
import { isNoPrefix } from '../utils/parser';
import {
  History,
  Trash2,
  Download,
  Copy,
  Check,
  Cloud,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  FileSpreadsheet
} from 'lucide-react';

interface HistoryViewProps {
  settings: AppSettings;
  openGuideModal: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ settings }) => {
  const [historyItems, setHistoryItems] = useState<ConversionHistoryItem[]>(loadHistory());
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<{ id: string; success: boolean; message: string } | null>(null);

  const handleClearAll = () => {
    if (confirm('Clear entire conversion history database?')) {
      clearHistory();
      setHistoryItems([]);
    }
  };

  const handleCopy = (item: ConversionHistoryItem) => {
    navigator.clipboard.writeText(item.csvContent);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownload = (item: ConversionHistoryItem) => {
    const blob = new Blob([item.csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', item.outputFileName || 'attendance_history.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSyncItem = async (item: ConversionHistoryItem) => {
    if (!settings.appsScriptUrl) {
      alert('Google Apps Script endpoint is not configured in Settings.');
      return;
    }

    setSyncingId(item.id);
    setSyncFeedback(null);

    const lines = item.csvContent.split('\n').filter(l => l.trim() && !l.startsWith(',,') && !l.startsWith(';;'));
    const rows = lines.map((l, i) => {
      const parts = l.split(item.delimiter || ',');
      const enNo = parts[0] || '';
      const dt = parts[1] || '';
      return {
        lineNumber: i + 1,
        enNo,
        dateTime: dt,
        convertedEnNo: enNo,
        normalizedDateTime: dt,
        csvLine: l,
        isValid: true,
      };
    });

    try {
      const result = await syncToGoogleAppsScript(
        settings.appsScriptUrl,
        rows,
        {
          sheetName: settings.sheetName || 'DataAbsensi',
          prefixUsed: item.prefixCode,
          originalFileName: item.originalFileName,
        }
      );

      if (result.success) {
        updateHistoryItem(item.id, {
          syncedToSheets: true,
          syncedAt: new Date().toISOString(),
        });
        setHistoryItems(loadHistory());
      }

      setSyncFeedback({
        id: item.id,
        success: result.success,
        message: result.message,
      });
    } catch (e: unknown) {
      setSyncFeedback({
        id: item.id,
        success: false,
        message: `Error: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setSyncingId(null);
    }
  };

  const filteredItems = historyItems.filter(item => {
    if (!search) return true;
    const s = search.toLowerCase();
    const prefixText = isNoPrefix(item.prefixCode) ? 'apa adanya' : item.prefixCode.toLowerCase();
    return (
      item.originalFileName.toLowerCase().includes(s) ||
      item.outputFileName.toLowerCase().includes(s) ||
      prefixText.includes(s)
    );
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      
      {/* Top Header Bar */}
      <div className="bg-white border border-slate-200 p-4 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div>
          <h2 className="text-xs font-black uppercase tracking-[0.2em] text-slate-800">
            Conversion Audit Logs
          </h2>
          <p className="text-[11px] text-slate-500 font-mono mt-0.5">
            Indexed local dataset &bull; {historyItems.length} records in cache
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {historyItems.length > 0 && (
            <button
              onClick={handleClearAll}
              className="flex items-center space-x-1 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-rose-600 bg-rose-50 hover:bg-rose-100 rounded transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Filter */}
      {historyItems.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by file name or prefix code..."
            className="w-full text-xs font-mono pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      )}

      {/* History Card Grid */}
      {historyItems.length === 0 ? (
        <div className="bg-white border border-slate-200 p-12 text-center space-y-3 rounded">
          <div className="w-12 h-12 bg-slate-100 rounded flex items-center justify-center mx-auto text-slate-400">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <h3 className="font-bold uppercase tracking-wider text-slate-700 text-xs">No History Records Found</h3>
          <p className="text-xs text-slate-400 font-mono max-w-sm mx-auto">
            Files processed in Transaksi view will automatically populate this audit trail.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 p-8 text-center text-xs font-mono text-slate-400 rounded">
          No records match query "{search}".
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 p-4 sm:p-5 rounded shadow-xs hover:border-slate-300 transition-all space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                    <h4 className="text-xs font-bold font-mono text-slate-900">
                      {item.outputFileName}
                    </h4>
                    <span className="text-[10px] font-mono font-bold bg-[#0F172A] text-emerald-400 px-2 py-0.5 rounded">
                      {isNoPrefix(item.prefixCode) ? 'APA ADANYA' : `CODE [${item.prefixCode}]`}
                    </span>
                    <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded uppercase">
                      Delim: {item.delimiter === ',' ? 'Comma' : 'Semicolon'}
                    </span>
                    {item.dateSeparator && (
                      <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold">
                        Tgl: [{item.dateSeparator}]
                      </span>
                    )}
                    <span className="text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded font-bold">
                      Enter: [{item.lineEnding === '\n' ? 'LF' : 'CRLF'}]
                    </span>
                    {item.filterApplied && (
                      <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded">
                        Filter: {item.filterApplied}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono mt-1">
                    Origin: <span className="text-slate-700 font-medium">{item.originalFileName}</span> &bull;{' '}
                    <span>{item.rowCount} parsed rows</span> &bull;{' '}
                    <span>{new Date(item.timestamp).toLocaleString('id-ID')}</span>
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    onClick={() => handleDownload(item)}
                    className="flex items-center space-x-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-bold uppercase tracking-wider transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>

                  <button
                    onClick={() => handleCopy(item)}
                    className="flex items-center space-x-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-bold uppercase tracking-wider transition-colors"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => handleSyncItem(item)}
                    disabled={syncingId === item.id}
                    className={`flex items-center space-x-1 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-colors ${
                      item.syncedToSheets
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                    }`}
                  >
                    {syncingId === item.id ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Syncing...</span>
                      </>
                    ) : item.syncedToSheets ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Sheets Synced</span>
                      </>
                    ) : (
                      <>
                        <Cloud className="w-3.5 h-3.5" />
                        <span>Sync Sheets</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Feedback status */}
              {syncFeedback && syncFeedback.id === item.id && (
                <div
                  className={`p-2.5 rounded text-xs font-mono flex items-center space-x-2 ${
                    syncFeedback.success
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border border-rose-200'
                  }`}
                >
                  {syncFeedback.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{syncFeedback.message}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import { AppSettings, ConversionResult, RawAttendanceRow, DateFilterSelection } from '../types';
import { parseAttendanceText, SAMPLE_TXT_DATA } from '../utils/parser';
import { syncToGoogleAppsScript, SyncResult } from '../utils/googleSheets';
import { saveHistoryItem, saveToLocalDatabase } from '../utils/storage';
import { DateTimeFilterCard } from './DateTimeFilterCard';
import {
  Upload,
  FileText,
  Download,
  Copy,
  Check,
  Cloud,
  ArrowRight,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Table,
  Code,
  Trash2,
  RefreshCw,
  Search,
  Settings,
  Terminal,
  FolderOpen,
  CheckSquare,
  FileCheck,
  Filter,
  Calendar,
  Database,
  Save
} from 'lucide-react';

interface TransactionViewProps {
  settings: AppSettings;
  onNavigateToSettings: () => void;
  openGuideModal: () => void;
}

export const TransactionView: React.FC<TransactionViewProps> = ({
  settings,
  onNavigateToSettings,
  openGuideModal,
}) => {
  // 1. Pilihan Kode Awal Absensi
  const defaultPrefix = settings.prefixCodes.find(p => p.isDefault)?.code || settings.prefixCodes[0]?.code || '2';
  const [selectedPrefix, setSelectedPrefix] = useState<string>(defaultPrefix);

  // 2. Input Box untuk File .txt / Raw Text
  const [rawInputText, setRawInputText] = useState<string>(SAMPLE_TXT_DATA);
  const [originalFileName, setOriginalFileName] = useState<string>('attendance_log_sample.txt');
  const [fileSizeStr, setFileSizeStr] = useState<string>('Sample Data (20 baris)');
  const [inputMode, setInputMode] = useState<'upload' | 'text'>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 3. Filter Kolom DateTime (Excel-Style)
  const [dateFilter, setDateFilter] = useState<DateFilterSelection>({
    enabled: false,
    selectedDateKeys: [],
  });

  // 4. Pilihan Pemisah (Delimiter: ',' atau ';')
  const [delimiter, setDelimiter] = useState<',' | ';'>(settings.defaultDelimiter || ',');

  // 5. Input Box Penamaan File .csv
  const generateDefaultFileName = (prefix: string) => {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `hasil_absensi_${prefix}_${today}.csv`;
  };
  const [outputFileName, setOutputFileName] = useState<string>(generateDefaultFileName(defaultPrefix));

  // 6. Hasil Konversi & Tab Preview
  const [conversionResult, setConversionResult] = useState<ConversionResult | null>(null);
  const [activeResultTab, setActiveResultTab] = useState<'terminal' | 'table'>('terminal');
  const [searchFilter, setSearchFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // Action states
  const [isCopied, setIsCopied] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncResult | null>(null);
  const [localDbFeedback, setLocalDbFeedback] = useState<{ success: boolean; message: string } | null>(null);

  // Sync with settings changes
  useEffect(() => {
    if (!settings.prefixCodes.some(p => p.code === selectedPrefix)) {
      const def = settings.prefixCodes.find(p => p.isDefault)?.code || settings.prefixCodes[0]?.code || '2';
      setSelectedPrefix(def);
    }
  }, [settings.prefixCodes, selectedPrefix]);

  // Execute Conversion
  const handleConvert = (
    textToParse: string = rawInputText,
    prefixToUse: string = selectedPrefix,
    delimToUse: ',' | ';' = delimiter,
    fileNameToUse: string = outputFileName,
    activeFilter: DateFilterSelection = dateFilter
  ) => {
    if (!textToParse.trim()) {
      setConversionResult(null);
      return;
    }

    const tag = settings.customHeaderPrefix || 'x';
    const result = parseAttendanceText(textToParse, {
      prefixCode: prefixToUse,
      delimiter: delimToUse,
      headerTag: tag,
      originalFileName,
      outputFileName: fileNameToUse,
      dateFilter: activeFilter,
    });

    setConversionResult(result);
    setSyncStatus(null);
    setCurrentPage(1);

    // Save to history if rows present
    if (result.validCount > 0) {
      saveHistoryItem({
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        originalFileName,
        outputFileName: fileNameToUse,
        prefixCode: prefixToUse,
        delimiter: delimToUse,
        rowCount: result.validCount,
        csvContent: result.csvContent,
        syncedToSheets: false,
        filterApplied: activeFilter.enabled ? `${result.validCount} dari ${result.totalUnfilteredValidCount} baris` : undefined,
      });
    }
  };

  // Run conversion whenever inputs change
  useEffect(() => {
    handleConvert(rawInputText, selectedPrefix, delimiter, outputFileName, dateFilter);
  }, [rawInputText, selectedPrefix, delimiter, outputFileName, dateFilter, settings.customHeaderPrefix]);

  const handleFileUpload = (file: File) => {
    if (!file) return;
    setOriginalFileName(file.name);
    setFileSizeStr(`${(file.size / 1024).toFixed(1)} KB`);

    const baseName = file.name.replace(/\.[^/.]+$/, '');
    const newOutName = `${baseName}_converted_${selectedPrefix}.csv`;
    setOutputFileName(newOutName);

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = (e.target?.result as string) || '';
      setRawInputText(content);
      // Reset filter on new file
      setDateFilter({
        enabled: false,
        selectedDateKeys: [],
      });
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleCopyCsv = () => {
    if (!conversionResult) return;
    navigator.clipboard.writeText(conversionResult.csvContent);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2500);
  };

  const handleDownloadCsv = async () => {
    if (!conversionResult) return;

    if ('showSaveFilePicker' in window) {
      try {
        const handle = await (window as unknown as {
          showSaveFilePicker: (options: unknown) => Promise<FileSystemFileHandle>;
        }).showSaveFilePicker({
          suggestedName: outputFileName,
          types: [
            {
              description: 'CSV File',
              accept: { 'text/csv': ['.csv'], 'text/plain': ['.txt'] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(conversionResult.csvContent);
        await writable.close();
        return;
      } catch (err: unknown) {
        if ((err as Error).name === 'AbortError') return;
      }
    }

    const blob = new Blob([conversionResult.csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', outputFileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveToLocalDb = () => {
    if (!conversionResult || conversionResult.validCount === 0) return;

    const res = saveToLocalDatabase(conversionResult.rows, {
      sourceFile: originalFileName,
      prefixUsed: selectedPrefix,
      delimiter,
      filterApplied: dateFilter.enabled ? `${conversionResult.validCount} dari ${conversionResult.totalUnfilteredValidCount} baris` : undefined,
    });

    setLocalDbFeedback(res);
    setTimeout(() => setLocalDbFeedback(null), 5000);
  };

  const handleSyncToSheets = async () => {
    if (!conversionResult || conversionResult.validCount === 0) return;

    // If Apps Script URL is empty, automatically save to Local Database as fallback!
    if (!settings.appsScriptUrl) {
      const localRes = saveToLocalDatabase(conversionResult.rows, {
        sourceFile: originalFileName,
        prefixUsed: selectedPrefix,
        delimiter,
        filterApplied: dateFilter.enabled ? `${conversionResult.validCount} dari ${conversionResult.totalUnfilteredValidCount} baris` : undefined,
      });

      setSyncStatus({
        success: true,
        message: `URL Google Apps Script belum diisi di Setting. Data sebanyak ${conversionResult.validCount} baris telah otomatis diamankan dan disimpan ke Database Lokal perangkat. Anda dapat mengisi Apps Script di menu Setting kapan saja.`,
      });
      return;
    }

    setIsSyncing(true);
    setSyncStatus(null);

    try {
      const result = await syncToGoogleAppsScript(
        settings.appsScriptUrl,
        conversionResult.rows,
        {
          sheetName: settings.sheetName || 'DataAbsensi',
          prefixUsed: selectedPrefix,
          originalFileName,
        }
      );
      setSyncStatus(result);
    } catch (e: unknown) {
      setSyncStatus({
        success: false,
        message: `Terjadi kesalahan sinkronisasi Google Sheets: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLoadSample = () => {
    setRawInputText(SAMPLE_TXT_DATA);
    setOriginalFileName('attendance_log_sample.txt');
    setFileSizeStr('Sample Data (20 baris)');
    setOutputFileName(generateDefaultFileName(selectedPrefix));
    setDateFilter({
      enabled: false,
      selectedDateKeys: [],
    });
  };

  const handleClear = () => {
    setRawInputText('');
    setOriginalFileName('');
    setFileSizeStr('0 KB');
    setConversionResult(null);
    setSyncStatus(null);
    setDateFilter({
      enabled: false,
      selectedDateKeys: [],
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Filtered rows for data table
  const filteredRows = (conversionResult?.rows || []).filter((r) => {
    if (!searchFilter) return true;
    const q = searchFilter.toLowerCase();
    return (
      r.enNo.toLowerCase().includes(q) ||
      r.convertedEnNo.toLowerCase().includes(q) ||
      r.dateTime.toLowerCase().includes(q) ||
      (r.name && r.name.toLowerCase().includes(q))
    );
  });

  const totalPages = Math.ceil(filteredRows.length / pageSize) || 1;
  const paginatedRows = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">

      {/* TOP STATUS & CONTROL BAR */}
      <div className="bg-white border border-slate-200 p-4 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded bg-[#0F172A] text-white flex items-center justify-center font-mono font-bold text-xs shrink-0">
            TX
          </div>
          <div>
            <div className="flex items-center space-x-2 flex-wrap">
              <h2 className="text-xs font-black uppercase tracking-[0.2em] text-slate-800">
                Menu Transaksi Konversi Mesin Absensi
              </h2>
              <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                RULE 1-5 AKTIF
              </span>
              {dateFilter.enabled && (
                <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-300 flex items-center space-x-1">
                  <Filter className="w-3 h-3" />
                  <span>FILTER TANGGAL AKTIF</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 font-mono mt-0.5">
              Ekstraksi EnNo &amp; DateTime &bull; Ganti Digit Pertama &bull; Filter DateTime &bull; Export CSV &bull; Penyimpanan Database Lokal &amp; Sheets
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={handleLoadSample}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
            title="Muat data contoh mesin absensi"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Load Sample</span>
          </button>
          <button
            onClick={handleClear}
            className="flex items-center space-x-1 px-3 py-1.5 bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
            title="Bersihkan input"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* MAIN TWO-COLUMN BALANCED GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* LEFT COLUMN: Pilihan Kode & Input File (6 cols) */}
        <section className="lg:col-span-6 bg-white border border-slate-200 p-5 sm:p-6 rounded flex flex-col gap-5 shadow-xs">
          
          {/* STEP 1: PILIHAN KODE AWAL ABSENSI */}
          <div className="space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-[11px] font-black text-slate-700 uppercase tracking-[0.15em] flex items-center space-x-1.5">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">1</span>
                <span>Pilihan Kode Awal Absensi (Inisial)</span>
              </h2>
              <button
                type="button"
                onClick={onNavigateToSettings}
                className="text-[10px] font-bold text-blue-600 hover:text-blue-800 uppercase tracking-wider flex items-center space-x-0.5 cursor-pointer"
              >
                <span>+ Tambah / Edit Kode</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <select
              value={selectedPrefix}
              onChange={(e) => {
                const newP = e.target.value;
                setSelectedPrefix(newP);
                setOutputFileName(generateDefaultFileName(newP));
              }}
              className="w-full text-xs sm:text-sm font-mono font-bold p-3 bg-slate-50 hover:bg-white border-2 border-slate-300 focus:border-blue-600 rounded outline-none transition-all cursor-pointer"
            >
              {settings.prefixCodes.map((item) => (
                <option key={item.id} value={item.code}>
                  Kode [{item.code}] &mdash; {item.label} {item.isDefault ? '(Default)' : ''}
                </option>
              ))}
            </select>

            {/* Quick prefix chips */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-[10px] font-mono text-slate-500 mr-1 uppercase">Pilihan Cepat:</span>
              {settings.prefixCodes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedPrefix(item.code);
                    setOutputFileName(generateDefaultFileName(item.code));
                  }}
                  className={`px-2.5 py-1 rounded text-xs font-mono font-bold transition-all cursor-pointer ${
                    selectedPrefix === item.code
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {item.code} ({item.label})
                </button>
              ))}
            </div>

            {/* Transform indicator */}
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono flex items-center justify-between text-slate-600">
              <span>Origin: <strong className="text-slate-800">000000045</strong></span>
              <ArrowRight className="w-3.5 h-3.5 text-blue-500" />
              <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-900">
                Hasil: <span className="font-bold text-emerald-600">{selectedPrefix}</span>00000045
              </span>
            </div>
          </div>

          {/* STEP 2: INPUT BOX UNTUK FILE .TXT */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-black text-slate-700 uppercase tracking-[0.15em] flex items-center space-x-1.5">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">2</span>
                <span>Input Box File .txt / Data Absensi</span>
              </h2>

              <div className="flex items-center bg-slate-100 p-0.5 rounded text-[10px] font-mono font-bold">
                <button
                  type="button"
                  onClick={() => setInputMode('upload')}
                  className={`px-2 py-0.5 rounded transition-all uppercase cursor-pointer ${
                    inputMode === 'upload' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Pilih File
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('text')}
                  className={`px-2 py-0.5 rounded transition-all uppercase cursor-pointer ${
                    inputMode === 'text' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Paste Teks
                </button>
              </div>
            </div>

            {/* Hidden native input for dialog */}
            <input
              ref={fileInputRef}
              id="file-txt-input"
              type="file"
              accept=".txt,.dat,.log,.csv,text/plain"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileUpload(e.target.files[0]);
                }
              }}
            />

            {inputMode === 'upload' ? (
              <div className="space-y-2.5">
                
                {/* PROMINENT TOMBOL PILIH FILE & INPUT BOX */}
                <div className="p-4 bg-slate-50 border-2 border-slate-300 rounded-lg space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    {/* Readonly input showing selected file */}
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 flex items-center justify-between px-3.5 py-3 bg-white border border-slate-300 rounded cursor-pointer hover:border-blue-500 transition-all shadow-xs"
                      title="Klik untuk memilih file .txt"
                    >
                      <div className="flex items-center space-x-2.5 overflow-hidden">
                        <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                        <div className="truncate">
                          <p className="text-xs font-mono font-bold text-slate-900 truncate">
                            {originalFileName || 'Belum ada file dipilih...'}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            {fileSizeStr || 'Klik tombol pilih file di kanan'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* BIG PROMINENT BROWSE BUTTON */}
                    <button
                      type="button"
                      id="btn-pilih-file-txt"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-black uppercase tracking-wider flex items-center justify-center space-x-2 transition-all shadow-md shadow-blue-500/20 cursor-pointer shrink-0"
                      title="Buka dialog pemilihan file .txt di komputer"
                    >
                      <FolderOpen className="w-4 h-4" />
                      <span>Pilih File .txt</span>
                    </button>
                  </div>

                  {/* Drag and drop secondary prompt */}
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border border-dashed rounded p-3 text-center transition-all cursor-pointer ${
                      isDragging
                        ? 'border-blue-500 bg-blue-100/60'
                        : 'border-slate-300 bg-white/70 hover:bg-blue-50/50'
                    }`}
                  >
                    <span className="text-[11px] text-slate-500 font-medium">
                      Atau seret &amp; lepas (drag &amp; drop) file .txt / .dat / .log ke area ini
                    </span>
                  </div>
                </div>

              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                  Editor / Kotak Paste Teks Absensi
                </label>
                <textarea
                  rows={6}
                  value={rawInputText}
                  onChange={(e) => setRawInputText(e.target.value)}
                  placeholder="Paste teks baris absensi di sini..."
                  className="w-full font-mono text-xs p-3 bg-slate-50 border border-slate-300 rounded focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none leading-relaxed"
                />
              </div>
            )}
          </div>

          {/* EXCEL-STYLE DATETIME FILTER CARD COMPONENT */}
          {conversionResult && conversionResult.availableDates.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <DateTimeFilterCard
                availableDates={conversionResult.availableDates}
                dateFilter={dateFilter}
                onChangeFilter={(newFilter) => setDateFilter(newFilter)}
                totalRowsCount={conversionResult.totalUnfilteredValidCount}
                filteredRowsCount={conversionResult.validCount}
              />
            </div>
          )}

          <div className="mt-auto p-3 bg-blue-50 border border-blue-100 rounded text-[11px] text-blue-800 font-medium">
            <p className="leading-relaxed">
              <strong>Aturan Ekstraksi:</strong> Hanya kolom <span className="font-mono font-bold">EnNo</span> dan <span className="font-mono font-bold">DateTime</span> yang diekstrak. Digit pertama EnNo diganti dengan kode awal terpilih.
            </p>
          </div>
        </section>

        {/* RIGHT COLUMN: Output & Delimiter Config (6 cols) */}
        <section className="lg:col-span-6 bg-white border border-slate-200 p-5 sm:p-6 rounded flex flex-col gap-5 shadow-xs">
          
          {/* STEP 3: LOKASI & PENAMAAN FILE .CSV */}
          <div className="space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-[11px] font-black text-slate-700 uppercase tracking-[0.15em] flex items-center space-x-1.5">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">3</span>
                <span>Penamaan File .CSV &amp; Pemisah (Delimiter)</span>
              </h2>
              <span className="text-[10px] font-mono font-bold text-slate-500">
                OUTPUT CONFIG
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Nama File .CSV Hasil Konversi
              </label>
              <input
                type="text"
                value={outputFileName}
                onChange={(e) => setOutputFileName(e.target.value)}
                placeholder="hasil_konversi_absensi.csv"
                className="w-full text-xs sm:text-sm font-mono p-3 bg-slate-50 border-2 border-slate-300 rounded outline-none focus:bg-white focus:border-blue-600 font-bold text-slate-800"
              />
              <p className="text-[10px] text-slate-400 mt-1 font-mono">
                Lokasi folder penyimpanan dapat ditentukan saat mengunduh file .CSV.
              </p>
            </div>

            {/* Delimiter Architecture Buttons */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Pilihan Karakter Pemisah (Pemisah &amp; Akhir Baris)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDelimiter(',')}
                  className={`p-3 text-xs font-bold rounded flex flex-col items-center justify-center transition-all cursor-pointer ${
                    delimiter === ','
                      ? 'border-2 border-blue-600 text-blue-600 bg-blue-50 shadow-xs'
                      : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <span className="uppercase tracking-wider">Koma ( , )</span>
                  <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5">Tag Header Baris 1: ,,x</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDelimiter(';')}
                  className={`p-3 text-xs font-bold rounded flex flex-col items-center justify-center transition-all cursor-pointer ${
                    delimiter === ';'
                      ? 'border-2 border-blue-600 text-blue-600 bg-blue-50 shadow-xs'
                      : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <span className="uppercase tracking-wider">Titik Koma ( ; )</span>
                  <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5">Tag Header Baris 1: ;;x</span>
                </button>
              </div>
              <p className="text-[10px] font-mono text-slate-500 mt-1.5 text-center">
                Format Baris: <span className="text-slate-900 font-bold">{selectedPrefix}00000045{delimiter}2025/05/12 15:47:14{delimiter}</span>
              </p>
            </div>
          </div>

          {/* STEP 4: PROSES KONVERSI & ACTIONS */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-black text-slate-700 uppercase tracking-[0.15em] flex items-center space-x-1.5">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">4</span>
                <span>Proses Konversi, Simpan &amp; Ekspor</span>
              </h2>
            </div>

            {/* Metrics summary banner */}
            <div className="grid grid-cols-3 gap-2 text-center p-2.5 bg-slate-50 border border-slate-200 rounded">
              <div>
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Baris Siap CSV</div>
                <div className="text-base font-mono font-bold text-blue-600">
                  {conversionResult?.validCount ?? 0}
                  {dateFilter.enabled && conversionResult && (
                    <span className="text-[10px] text-slate-500 font-normal ml-1">
                      /{conversionResult.totalUnfilteredValidCount}
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Teks Asli</div>
                <div className="text-base font-mono font-bold text-slate-700">{conversionResult?.totalLines ?? 0}</div>
              </div>
              <div>
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Dilewati / Filter</div>
                <div className={`text-base font-mono font-bold ${
                  (conversionResult?.errorCount || 0) + ((conversionResult?.totalUnfilteredValidCount || 0) - (conversionResult?.validCount || 0)) > 0
                    ? 'text-amber-600'
                    : 'text-slate-400'
                }`}>
                  {(conversionResult?.errorCount || 0) + ((conversionResult?.totalUnfilteredValidCount || 0) - (conversionResult?.validCount || 0))}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              <button
                type="button"
                id="btn-download-csv"
                onClick={handleDownloadCsv}
                disabled={!conversionResult || conversionResult.validCount === 0}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-black py-3.5 rounded shadow-xl shadow-blue-500/20 tracking-[0.1em] text-xs sm:text-sm uppercase flex items-center justify-center space-x-2 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  Simpan / Unduh File .CSV
                  {dateFilter.enabled && conversionResult ? ` (${conversionResult.validCount} Baris)` : ''}
                </span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  id="btn-copy-csv"
                  onClick={handleCopyCsv}
                  disabled={!conversionResult || conversionResult.validCount === 0}
                  className="py-2.5 px-3 bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white rounded text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin CSV</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  id="btn-save-local-db"
                  onClick={handleSaveToLocalDb}
                  disabled={!conversionResult || conversionResult.validCount === 0}
                  className="py-2.5 px-3 bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 border border-slate-300 rounded text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                  title="Simpan data ke Database Lokal Perangkat"
                >
                  <Database className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Simpan Lokal</span>
                </button>

                <button
                  type="button"
                  id="btn-sync-sheets"
                  onClick={handleSyncToSheets}
                  disabled={isSyncing || !conversionResult || conversionResult.validCount === 0}
                  className="py-2.5 px-3 bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 rounded text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                  title="Sinkronisasi ke Google Sheets atau amankan ke Database Lokal"
                >
                  {isSyncing ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                      <span>Syncing...</span>
                    </>
                  ) : (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-blue-600" />
                      <span>Sync Sheets</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Local Database Saved Notification */}
            {localDbFeedback && (
              <div
                className={`p-3 rounded border text-xs flex items-start space-x-2.5 transition-all ${
                  localDbFeedback.success
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {localDbFeedback.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className="font-bold">{localDbFeedback.success ? 'Tersimpan di Database Lokal' : 'Gagal Menyimpan'}</p>
                  <p className="text-[11px] mt-0.5">{localDbFeedback.message}</p>
                </div>
              </div>
            )}

            {/* Sync Status Feedback */}
            {syncStatus && (
              <div
                className={`p-3 rounded border text-xs flex items-start space-x-2.5 transition-all ${
                  syncStatus.success
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {syncStatus.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className="font-bold">{syncStatus.success ? 'Berhasil Diproses' : 'Pemberitahuan'}</p>
                  <p className="text-[11px] mt-0.5">{syncStatus.message}</p>
                </div>
              </div>
            )}
          </div>
        </section>

      </div>

      {/* LIVE CONVERSION TERMINAL & DATA PREVIEW */}
      {conversionResult && (
        <section className="bg-[#0F172A] rounded-lg p-5 sm:p-6 flex flex-col text-slate-100 border border-slate-800 shadow-xl overflow-hidden">
          
          {/* Terminal Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4 mb-4">
            <div className="flex items-center space-x-3 flex-wrap">
              <h2 className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em]">
                Live Preview Hasil Konversi (.CSV)
              </h2>
              <div className="flex items-center space-x-1.5 font-mono text-[10px] bg-slate-800 px-2.5 py-0.5 rounded text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>
                  STATUS: OK ({conversionResult.validCount} BARIS {dateFilter.enabled ? 'TERFILTER' : 'VALID'})
                </span>
              </div>
            </div>

            {/* View switcher & Search */}
            <div className="flex items-center space-x-2">
              {activeResultTab === 'table' && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchFilter}
                    onChange={(e) => {
                      setSearchFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Cari EnNo / Nama..."
                    className="text-xs pl-8 pr-3 py-1 bg-slate-800 border border-slate-700 rounded text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 w-44"
                  />
                </div>
              )}

              <div className="flex items-center bg-slate-800 p-0.5 rounded text-xs font-mono font-bold">
                <button
                  type="button"
                  onClick={() => setActiveResultTab('terminal')}
                  className={`flex items-center space-x-1 px-3 py-1 rounded transition-all uppercase cursor-pointer ${
                    activeResultTab === 'terminal'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Format CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveResultTab('table')}
                  className={`flex items-center space-x-1 px-3 py-1 rounded transition-all uppercase cursor-pointer ${
                    activeResultTab === 'table'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Table className="w-3.5 h-3.5" />
                  <span>Tabel Grid</span>
                </button>
              </div>
            </div>
          </div>

          {/* TAB 1: GEOMETRIC TERMINAL VIEW */}
          {activeResultTab === 'terminal' && (
            <div className="font-mono text-xs sm:text-sm leading-relaxed overflow-x-auto">
              <div className="text-slate-500 text-xs mb-3 border-b border-slate-800/80 pb-2 flex flex-wrap justify-between gap-2">
                <span>Nama File Target: {outputFileName}</span>
                <span>
                  Prefix: [{selectedPrefix}] &bull; Delimiter: [{delimiter}] &bull;{' '}
                  {dateFilter.enabled ? (
                    <span className="text-emerald-400 font-bold">Filter Tanggal Aktif ({conversionResult.validCount} Baris)</span>
                  ) : (
                    <span>Semua Tanggal ({conversionResult.validCount} Baris)</span>
                  )}
                </span>
              </div>

              <div className="space-y-1 text-slate-300">
                {/* Header Tag */}
                <div className="text-slate-500 font-bold">
                  {conversionResult.headerLine}
                </div>

                {/* Converted Rows with Neon Emerald Highlight on Initial Digit */}
                {conversionResult.rows.filter(r => r.isValid).slice(0, 20).map((row, i) => {
                  const restOfEnNo = row.convertedEnNo.slice(selectedPrefix.length);
                  return (
                    <div key={row.lineNumber} className="hover:bg-slate-800/40 px-1 py-0.5 rounded transition-colors flex items-center space-x-2">
                      <span className="text-slate-600 text-[11px] w-6 text-right select-none">{i + 1}</span>
                      <span>
                        <span className="text-emerald-400 font-bold">{selectedPrefix}</span>
                        <span>{restOfEnNo}</span>
                        <span className="text-blue-400">{delimiter}</span>
                        <span className="text-slate-200">{row.normalizedDateTime}</span>
                        <span className="text-blue-400">{delimiter}</span>
                      </span>
                      {row.name && (
                        <span className="text-slate-600 text-xs italic ml-3 hidden sm:inline">
                          // {row.name}
                        </span>
                      )}
                    </div>
                  );
                })}

                {conversionResult.rows.filter(r => r.isValid).length > 20 && (
                  <p className="text-slate-600 italic mt-3 pt-2 border-t border-slate-800 text-xs">
                    [... {conversionResult.rows.filter(r => r.isValid).length - 20} baris lainnya dipotong untuk pratinjau. Unduh file .CSV untuk data lengkap.]
                  </p>
                )}

                {conversionResult.rows.filter(r => r.isValid).length === 0 && (
                  <div className="p-4 text-center text-amber-400 bg-amber-950/30 border border-amber-900/50 rounded">
                    Tidak ada data absensi yang sesuai dengan filter DateTime yang dipilih.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: GEOMETRIC DATA GRID */}
          {activeResultTab === 'table' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">EnNo (Hasil)</th>
                    <th className="py-2.5 px-3">DateTime</th>
                    <th className="py-2.5 px-3">EnNo Asli</th>
                    <th className="py-2.5 px-3">Nama</th>
                    <th className="py-2.5 px-3">Format Baris CSV</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {/* Header row representation */}
                  <tr className="bg-slate-800/40 text-blue-300">
                    <td className="py-2 px-3 text-slate-600">0</td>
                    <td colSpan={4} className="py-2 px-3 text-slate-400 italic">
                      [Tag Header Baris 1]
                    </td>
                    <td className="py-2 px-3 text-blue-400 font-bold font-mono">
                      {conversionResult.headerLine}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="px-1.5 py-0.5 bg-blue-900/60 text-blue-300 text-[10px] rounded">
                        HEADER
                      </span>
                    </td>
                  </tr>

                  {paginatedRows.map((row, idx) => (
                    <tr key={row.lineNumber} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2 px-3 text-slate-600">
                        {(currentPage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-2 px-3 font-bold text-emerald-400">
                        {row.convertedEnNo}
                      </td>
                      <td className="py-2 px-3 text-slate-200">
                        {row.normalizedDateTime}
                      </td>
                      <td className="py-2 px-3 text-slate-500">
                        {row.enNo}
                      </td>
                      <td className="py-2 px-3 text-slate-400 capitalize">
                        {row.name || '-'}
                      </td>
                      <td className="py-2 px-3 text-slate-300 bg-slate-950/40 text-[11px]">
                        {row.csvLine}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                          row.isValid ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/50' : 'bg-rose-950 text-rose-400'
                        }`}>
                          {row.isValid ? 'VALID' : 'ERR'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="pt-3 mt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono">
                  <span>
                    Halaman {currentPage} dari {totalPages} ({filteredRows.length} total baris)
                  </span>
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                      disabled={currentPage === 1}
                      className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 disabled:opacity-30 hover:bg-slate-700 cursor-pointer"
                    >
                      PREV
                    </button>
                    <button
                      onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 disabled:opacity-30 hover:bg-slate-700 cursor-pointer"
                    >
                      NEXT
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        </section>
      )}

    </div>
  );
};

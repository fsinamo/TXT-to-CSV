import React, { useState, useEffect, useRef } from 'react';
import {
  AppSettings,
  ConversionResult,
  RawAttendanceRow,
  DateFilterSelection,
  EnNoFilterSelection,
  ColumnFilterConfig,
  DetectedColumn
} from '../types';
import { parseAttendanceText, detectFileStructure, SAMPLE_TXT_DATA, NO_PREFIX_CODE, isNoPrefix } from '../utils/parser';
import { syncToGoogleAppsScript, SyncResult } from '../utils/googleSheets';
import { saveHistoryItem, saveToLocalDatabase } from '../utils/storage';
import { DateTimeFilterCard } from './DateTimeFilterCard';
import { EnNoFilterCard } from './EnNoFilterCard';
import { ColumnFilterCard } from './ColumnFilterCard';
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
  Save,
  Columns,
  Hash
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
  const defaultPrefix = settings.defaultUseRawEnNo
    ? NO_PREFIX_CODE
    : (settings.prefixCodes.find(p => p.isDefault)?.code || settings.prefixCodes[0]?.code || '2');
  const [selectedPrefix, setSelectedPrefix] = useState<string>(defaultPrefix);

  // 2. Input Box untuk File .txt / Raw Text
  const [rawInputText, setRawInputText] = useState<string>(SAMPLE_TXT_DATA);
  const [originalFileName, setOriginalFileName] = useState<string>('attendance_log_sample.txt');
  const [fileSizeStr, setFileSizeStr] = useState<string>('Sample Data (20 baris)');
  const [inputMode, setInputMode] = useState<'upload' | 'text'>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 3. Filter Kolom Sumber Data (.txt Column Filter & Mapping)
  const initialStructure = detectFileStructure(SAMPLE_TXT_DATA, 'auto');
  const [columnFilter, setColumnFilter] = useState<ColumnFilterConfig>({
    inputDelimiter: 'auto',
    hasHeaderRow: initialStructure.hasHeader,
    enNoColumnId: initialStructure.defaultEnNoId,
    dateTimeColumnId: initialStructure.defaultDateTimeId,
    selectedColumnIds: initialStructure.defaultSelectedIds,
  });

  // 4. Filter Kolom DateTime (Excel-Style)
  const [dateFilter, setDateFilter] = useState<DateFilterSelection>({
    enabled: false,
    selectedDateKeys: [],
  });

  // 4b. Filter Nomor Absen (EnNo): Semua atau Tertentu
  const [enNoFilter, setEnNoFilter] = useState<EnNoFilterSelection>({
    enabled: false,
    selectedEnNos: [],
  });

  // 5. Pilihan Pemisah Output CSV (Delimiter: ',' atau ';')
  const [delimiter, setDelimiter] = useState<',' | ';'>(settings.defaultDelimiter || ',');

  // 5b. Pilihan Pemisah Karakter Tanggal (Date Separator: '-' atau '/')
  const [dateSeparator, setDateSeparator] = useState<'-' | '/'>(settings.defaultDateSeparator || '/');

  // 5c. Pilihan Tanda Enter / Line Break Akhir Baris ('\r\n' atau '\n')
  const [lineEnding, setLineEnding] = useState<'\r\n' | '\n'>(settings.defaultLineEnding || '\r\n');

  // 6. Input Box Penamaan File .csv
  const generateDefaultFileName = (prefix: string) => {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const slug = isNoPrefix(prefix) ? 'asli' : prefix;
    return `hasil_absensi_${slug}_${today}.csv`;
  };
  const [outputFileName, setOutputFileName] = useState<string>(generateDefaultFileName(defaultPrefix));

  // 7. Hasil Konversi & Tab Preview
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
    if (!isNoPrefix(selectedPrefix) && !settings.prefixCodes.some(p => p.code === selectedPrefix)) {
      const def = settings.defaultUseRawEnNo
        ? NO_PREFIX_CODE
        : (settings.prefixCodes.find(p => p.isDefault)?.code || settings.prefixCodes[0]?.code || '2');
      setSelectedPrefix(def);
    }
  }, [settings.prefixCodes, settings.defaultUseRawEnNo, selectedPrefix]);

  useEffect(() => {
    if (settings.defaultDateSeparator) {
      setDateSeparator(settings.defaultDateSeparator);
    }
  }, [settings.defaultDateSeparator]);

  useEffect(() => {
    if (settings.defaultLineEnding) {
      setLineEnding(settings.defaultLineEnding);
    }
  }, [settings.defaultLineEnding]);

  const buildFilterSummary = (
    result: ConversionResult,
    activeDateFilter: DateFilterSelection,
    activeEnNoFilter: EnNoFilterSelection
  ) => {
    const selectedColNames = (result.detectedColumns || [])
      .filter(c => result.selectedColumnIds.includes(c.id))
      .map(c => c.label.split(' ')[0])
      .join('+');

    const parts: string[] = [];
    if (activeDateFilter.enabled) {
      parts.push(`Tgl: ${activeDateFilter.selectedDateKeys.length} tgl`);
    }
    if (activeEnNoFilter.enabled) {
      parts.push(`EnNo: ${activeEnNoFilter.selectedEnNos.length} no`);
    }
    if (activeDateFilter.enabled || activeEnNoFilter.enabled) {
      parts.push(`${result.validCount}/${result.totalUnfilteredValidCount} baris`);
    }
    parts.push(`Kolom: [${selectedColNames}]`);
    return parts.join(' | ');
  };

  // Execute Conversion
  const handleConvert = (
    textToParse: string = rawInputText,
    prefixToUse: string = selectedPrefix,
    delimToUse: ',' | ';' = delimiter,
    dateSepToUse: '-' | '/' = dateSeparator,
    lineEndingToUse: '\r\n' | '\n' = lineEnding,
    fileNameToUse: string = outputFileName,
    activeFilter: DateFilterSelection = dateFilter,
    activeEnNoFilter: EnNoFilterSelection = enNoFilter,
    activeColFilter: ColumnFilterConfig = columnFilter
  ) => {
    if (!textToParse.trim()) {
      setConversionResult(null);
      return;
    }

    const tag = settings.customHeaderPrefix || 'x';
    const result = parseAttendanceText(textToParse, {
      prefixCode: prefixToUse,
      delimiter: delimToUse,
      dateSeparator: dateSepToUse,
      lineEnding: lineEndingToUse,
      headerTag: tag,
      originalFileName,
      outputFileName: fileNameToUse,
      dateFilter: activeFilter,
      enNoFilter: activeEnNoFilter,
      columnFilter: activeColFilter,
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
        dateSeparator: dateSepToUse,
        lineEnding: lineEndingToUse,
        rowCount: result.validCount,
        csvContent: result.csvContent,
        syncedToSheets: false,
        filterApplied: buildFilterSummary(result, activeFilter, activeEnNoFilter),
      });
    }
  };

  // Run conversion whenever inputs change
  useEffect(() => {
    handleConvert(
      rawInputText,
      selectedPrefix,
      delimiter,
      dateSeparator,
      lineEnding,
      outputFileName,
      dateFilter,
      enNoFilter,
      columnFilter
    );
  }, [rawInputText, selectedPrefix, delimiter, dateSeparator, lineEnding, outputFileName, dateFilter, enNoFilter, columnFilter, settings.customHeaderPrefix]);

  const handleFileUpload = (file: File) => {
    if (!file) return;
    setOriginalFileName(file.name);
    setFileSizeStr(`${(file.size / 1024).toFixed(1)} KB`);

    const baseName = file.name.replace(/\.[^/.]+$/, '');
    const prefixSlug = isNoPrefix(selectedPrefix) ? 'asli' : selectedPrefix;
    const newOutName = `${baseName}_converted_${prefixSlug}.csv`;
    setOutputFileName(newOutName);

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = (e.target?.result as string) || '';
      setRawInputText(content);
      
      // Auto-detect columns from uploaded file
      const detected = detectFileStructure(content, columnFilter.inputDelimiter);
      setColumnFilter({
        inputDelimiter: columnFilter.inputDelimiter,
        hasHeaderRow: detected.hasHeader,
        enNoColumnId: detected.defaultEnNoId,
        dateTimeColumnId: detected.defaultDateTimeId,
        selectedColumnIds: detected.defaultSelectedIds,
      });

      // Reset date & EnNo filters on new file
      setDateFilter({
        enabled: false,
        selectedDateKeys: [],
      });
      setEnNoFilter({
        enabled: false,
        selectedEnNos: [],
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
      dateSeparator,
      lineEnding,
      filterApplied: buildFilterSummary(conversionResult, dateFilter, enNoFilter),
    });

    setLocalDbFeedback(res);
    setTimeout(() => setLocalDbFeedback(null), 5000);
  };

  const handleSyncToSheets = async () => {
    if (!conversionResult || conversionResult.validCount === 0) return;

    // If Apps Script URL is empty, automatically save to Local Database as fallback!
    if (!settings.appsScriptUrl) {
      saveToLocalDatabase(conversionResult.rows, {
        sourceFile: originalFileName,
        prefixUsed: selectedPrefix,
        delimiter,
        dateSeparator,
        lineEnding,
        filterApplied: buildFilterSummary(conversionResult, dateFilter, enNoFilter),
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
    
    const detected = detectFileStructure(SAMPLE_TXT_DATA, 'auto');
    setColumnFilter({
      inputDelimiter: 'auto',
      hasHeaderRow: detected.hasHeader,
      enNoColumnId: detected.defaultEnNoId,
      dateTimeColumnId: detected.defaultDateTimeId,
      selectedColumnIds: detected.defaultSelectedIds,
    });

    setDateFilter({
      enabled: false,
      selectedDateKeys: [],
    });
    setEnNoFilter({
      enabled: false,
      selectedEnNos: [],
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
    setEnNoFilter({
      enabled: false,
      selectedEnNos: [],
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

  // Active selected columns definitions for dynamic rendering
  const activeSelectedColumns = (conversionResult?.detectedColumns || []).filter(c =>
    (columnFilter.selectedColumnIds || []).includes(c.id)
  );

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
              {columnFilter.selectedColumnIds.length > 0 && (
                <span className="text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-200 flex items-center space-x-1">
                  <Columns className="w-3 h-3" />
                  <span>{columnFilter.selectedColumnIds.length} KOLOM DIPILIH</span>
                </span>
              )}
              {dateFilter.enabled && (
                <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-300 flex items-center space-x-1">
                  <Filter className="w-3 h-3" />
                  <span>FILTER TANGGAL AKTIF</span>
                </span>
              )}
              {enNoFilter.enabled && (
                <span className="text-[10px] font-mono font-bold bg-teal-50 text-teal-700 px-2 py-0.5 rounded border border-teal-300 flex items-center space-x-1">
                  <Hash className="w-3 h-3" />
                  <span>FILTER ENNO ({enNoFilter.selectedEnNos.length})</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 font-mono mt-0.5">
              Filter Kolom Sumber .txt &bull; Filter DateTime &bull; Filter EnNo &bull; Export CSV &bull; Database Lokal &amp; Sheets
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
                  Kode [{item.code}] &mdash; {item.label} {!settings.defaultUseRawEnNo && item.isDefault ? '(Default)' : ''}
                </option>
              ))}
              <option value={NO_PREFIX_CODE}>
                Tanpa Awalan &mdash; Ambil Apa Adanya (Sesuai File .txt) {settings.defaultUseRawEnNo ? '(Default)' : ''}
              </option>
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
              <button
                type="button"
                onClick={() => {
                  setSelectedPrefix(NO_PREFIX_CODE);
                  setOutputFileName(generateDefaultFileName(NO_PREFIX_CODE));
                }}
                className={`px-2.5 py-1 rounded text-xs font-mono font-bold transition-all cursor-pointer ${
                  isNoPrefix(selectedPrefix)
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                Apa Adanya (Tanpa Awalan)
              </button>
            </div>

            {/* Transform indicator */}
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono flex items-center justify-between text-slate-600">
              <div>
                <span>Origin: <strong className="text-slate-800">45</strong> / <strong className="text-slate-800">000000045</strong></span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-blue-500" />
              <div className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-900">
                {isNoPrefix(selectedPrefix) ? (
                  <span>Hasil: <span className="font-bold text-emerald-600">45</span> / <span className="font-bold text-emerald-600">000000045</span> <span className="text-[10px] text-emerald-600 font-bold">(Apa Adanya)</span></span>
                ) : (
                  <span>Hasil: <span className="font-bold text-emerald-600">{selectedPrefix}</span>00000045 <span className="text-[10px] text-blue-600 font-bold">(9 digit)</span></span>
                )}
              </div>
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

          {/* ENNO (NOMOR ABSEN) FILTER CARD COMPONENT */}
          {conversionResult && conversionResult.availableEnNos.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <EnNoFilterCard
                availableEnNos={conversionResult.availableEnNos}
                enNoFilter={enNoFilter}
                onChangeFilter={(newFilter) => setEnNoFilter(newFilter)}
                selectedPrefix={selectedPrefix}
                totalRowsCount={conversionResult.totalUnfilteredValidCount}
                filteredRowsCount={conversionResult.validCount}
              />
            </div>
          )}

          <div className="mt-auto p-3 bg-blue-50 border border-blue-100 rounded text-[11px] text-blue-800 font-medium">
            {isNoPrefix(selectedPrefix) ? (
              <p className="leading-relaxed">
                <strong>Aturan EnNo (Mode Apa Adanya):</strong> Nomor absensi diambil <strong>apa adanya</strong> sesuai isi berkas .txt tanpa penggantian digit pertama, tanpa tambahan awalan, dan tanpa perubahan jumlah digit.
              </p>
            ) : (
              <p className="leading-relaxed">
                <strong>Aturan EnNo (Urutan 1):</strong> Total panjang nomor absensi selalu dipastikan <strong>tepat 9 digit</strong>. Jika nomor dari berkas .txt kurang dari 9 digit (misal: <code>45</code> atau <code>0045</code>), sistem akan otomatis menambahkan angka nol di depan (leading zero) dan mengganti digit pertama dengan kode awalan terpilih [<strong>{selectedPrefix}</strong>] &rarr; menjadi <code>{selectedPrefix}00000045</code> (9 digit).
              </p>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: Output, Delimiter Config & Column Filter (6 cols) */}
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
                Pilihan Karakter Pemisah Kolom (Delimiter CSV)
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
            </div>

            {/* Date Separator Architecture Buttons (- or /) */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Pilihan Pemisah Karakter Tanggal (Date Separator)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDateSeparator('/')}
                  className={`p-3 text-xs font-bold rounded flex flex-col items-center justify-center transition-all cursor-pointer ${
                    dateSeparator === '/'
                      ? 'border-2 border-emerald-600 text-emerald-700 bg-emerald-50 shadow-xs'
                      : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <span className="uppercase tracking-wider">Garis Miring ( / )</span>
                  <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5">2025/05/12 15:47:14</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDateSeparator('-')}
                  className={`p-3 text-xs font-bold rounded flex flex-col items-center justify-center transition-all cursor-pointer ${
                    dateSeparator === '-'
                      ? 'border-2 border-emerald-600 text-emerald-700 bg-emerald-50 shadow-xs'
                      : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <span className="uppercase tracking-wider">Strip / Minus ( - )</span>
                  <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5">2025-05-12 15:47:14</span>
                </button>
              </div>
            </div>

            {/* Line Break (Enter) Architecture Buttons (\r\n or \n) */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider flex items-center justify-between">
                <span>Pilihan Tanda Enter / Line Break Akhir Baris</span>
                <span className="text-[10px] text-indigo-600 font-mono font-normal lowercase">baris per baris</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLineEnding('\r\n')}
                  className={`p-3 text-xs font-bold rounded flex flex-col items-center justify-center transition-all cursor-pointer ${
                    lineEnding === '\r\n'
                      ? 'border-2 border-indigo-600 text-indigo-700 bg-indigo-50 shadow-xs'
                      : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <span className="uppercase tracking-wider flex items-center space-x-1">
                    <span>Windows CRLF (\r\n)</span>
                  </span>
                  <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5">Enter Standar Mesin Absensi</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLineEnding('\n')}
                  className={`p-3 text-xs font-bold rounded flex flex-col items-center justify-center transition-all cursor-pointer ${
                    lineEnding === '\n'
                      ? 'border-2 border-indigo-600 text-indigo-700 bg-indigo-50 shadow-xs'
                      : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <span className="uppercase tracking-wider flex items-center space-x-1">
                    <span>Unix LF (\n)</span>
                  </span>
                  <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5">Enter Standar Linux / Mac</span>
                </button>
              </div>
              <p className="text-[10px] font-mono text-slate-500 mt-2 text-center flex items-center justify-center flex-wrap gap-1">
                <span>Format Output:</span>
                <span className="text-slate-900 font-bold bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  {isNoPrefix(selectedPrefix) ? '000000045' : `${selectedPrefix}00000045`}{delimiter}2025{dateSeparator}05{dateSeparator}12 15:47:14{delimiter}
                </span>
                <span className="text-indigo-700 bg-indigo-50 border border-indigo-200 font-bold px-1.5 py-0.5 rounded font-mono text-[10px] flex items-center space-x-1" title="Tanda enter / line break disetiap akhir baris">
                  <span>↵</span>
                  <span>{lineEnding === '\r\n' ? 'CRLF (Enter)' : 'LF (Enter)'}</span>
                </span>
              </p>
              <p className="text-[10px] text-slate-400 font-mono text-center mt-0.5">
                Setiap akhir baris data otomatis diakhiri tanda enter (line break) agar hasil .csv dianggap baris per baris.
              </p>
            </div>
          </div>

          {/* DYNAMIC COLUMN FILTER & MAPPING CARD */}
          {conversionResult && conversionResult.detectedColumns.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <ColumnFilterCard
                detectedColumns={conversionResult.detectedColumns}
                columnFilter={columnFilter}
                onChangeColumnFilter={(newColFilter) => setColumnFilter(newColFilter)}
                selectedPrefix={selectedPrefix}
                dateSeparator={dateSeparator}
              />
            </div>
          )}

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
                  {(dateFilter.enabled || enNoFilter.enabled) && conversionResult && (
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
                  {(dateFilter.enabled || enNoFilter.enabled) && conversionResult ? ` (${conversionResult.validCount} Baris)` : ''}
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
                  STATUS: OK ({conversionResult.validCount} BARIS {(dateFilter.enabled || enNoFilter.enabled) ? 'TERFILTER' : 'VALID'} &bull; {columnFilter.selectedColumnIds.length} KOLOM)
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
                    placeholder="Cari data..."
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
                <span>Nama File: <strong className="text-slate-300">{outputFileName}</strong></span>
                <span>
                  Prefix: [<strong className="text-emerald-400">{isNoPrefix(selectedPrefix) ? 'Apa Adanya' : selectedPrefix}</strong>] &bull; Delim: [{delimiter}] &bull; Line Break: [<strong className="text-indigo-400">{lineEnding === '\r\n' ? 'CRLF' : 'LF'}</strong>] &bull; Kolom:{' '}
                  <span className="text-blue-300 font-bold">
                    [{conversionResult.detectedColumns.filter(c => columnFilter.selectedColumnIds.includes(c.id)).map(c => c.label.split(' ')[0]).join(' &rarr; ')}]
                  </span>
                </span>
              </div>

              <div className="space-y-1 text-slate-300">
                {/* Header Tag */}
                <div className="text-slate-500 font-bold flex items-center space-x-1.5">
                  <span>{conversionResult.headerLine}</span>
                  <span className="text-[9px] text-indigo-300 font-mono px-1 py-0.2 bg-indigo-950/70 rounded border border-indigo-800/60 select-none" title="Diakhiri tanda enter / line break">↵</span>
                </div>

                {/* Converted Rows */}
                {conversionResult.rows.filter(r => r.isValid).slice(0, 25).map((row, i) => (
                  <div key={row.lineNumber} className="hover:bg-slate-800/40 px-1 py-0.5 rounded transition-colors flex items-center space-x-2">
                    <span className="text-slate-600 text-[11px] w-6 text-right select-none">{i + 1}</span>
                    <span className="text-slate-200">
                      {row.csvLine}
                    </span>
                    <span className="text-[9px] text-indigo-300 font-mono px-1 py-0.2 bg-indigo-950/70 rounded border border-indigo-800/60 select-none shrink-0" title={`Diakhiri tanda enter / line break (${lineEnding === '\r\n' ? 'CRLF \\r\\n' : 'LF \\n'})`}>
                      ↵
                    </span>
                    {row.name && (
                      <span className="text-slate-600 text-xs italic ml-3 hidden sm:inline truncate">
                        // {row.name}
                      </span>
                    )}
                  </div>
                ))}

                {conversionResult.rows.filter(r => r.isValid).length > 25 && (
                  <p className="text-slate-600 italic mt-3 pt-2 border-t border-slate-800 text-xs">
                    [... {conversionResult.rows.filter(r => r.isValid).length - 25} baris lainnya dipotong untuk pratinjau. Unduh file .CSV untuk data lengkap.]
                  </p>
                )}

                {conversionResult.rows.filter(r => r.isValid).length === 0 && (
                  <div className="p-4 text-center text-amber-400 bg-amber-950/30 border border-amber-900/50 rounded">
                    Tidak ada data absensi yang sesuai dengan filter DateTime, Nomor Absen (EnNo), atau Kolom yang dipilih.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: DYNAMIC GEOMETRIC DATA GRID */}
          {activeResultTab === 'table' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    {activeSelectedColumns.map(col => (
                      <th key={col.id} className="py-2.5 px-3">
                        {col.label}
                        {col.id === columnFilter.enNoColumnId && (
                          <span className="text-emerald-400 ml-1">
                            {isNoPrefix(selectedPrefix) ? '(Apa Adanya)' : `(Digit 1: ${selectedPrefix})`}
                          </span>
                        )}
                      </th>
                    ))}
                    <th className="py-2.5 px-3">Format Output CSV</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {/* Header row representation */}
                  <tr className="bg-slate-800/40 text-blue-300">
                    <td className="py-2 px-3 text-slate-600">0</td>
                    <td colSpan={activeSelectedColumns.length} className="py-2 px-3 text-slate-400 italic">
                      [Tag Header Baris 1: {conversionResult.headerLine}]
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

                      {activeSelectedColumns.map(col => {
                        const isEnNo = col.id === columnFilter.enNoColumnId || col.role === 'enNo';
                        const isDateTime = col.id === columnFilter.dateTimeColumnId || col.role === 'dateTime';

                        let displayVal = '-';
                        if (isEnNo) {
                          displayVal = row.convertedEnNo;
                        } else if (isDateTime) {
                          displayVal = row.normalizedDateTime;
                        } else if (row.extractedValues && row.extractedValues[col.id] !== undefined) {
                          displayVal = row.extractedValues[col.id];
                        } else if (row.rawColumns && row.rawColumns[col.index] !== undefined) {
                          displayVal = row.rawColumns[col.index];
                        }

                        return (
                          <td
                            key={col.id}
                            className={`py-2 px-3 ${
                              isEnNo
                                ? 'font-bold text-emerald-400'
                                : isDateTime
                                ? 'text-slate-200'
                                : 'text-slate-300'
                            }`}
                          >
                            {displayVal || '-'}
                          </td>
                        );
                      })}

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

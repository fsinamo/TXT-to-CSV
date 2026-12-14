import React, { useState, useEffect } from 'react';
import { AppSettings, PrefixCode, LocalDatabaseEntry } from '../types';
import { testAppsScriptConnection } from '../utils/googleSheets';
import {
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  FileCode,
  Check,
  RotateCcw,
  Database,
  Sliders,
  Cloud,
  Tag,
  HardDrive,
  CheckCircle,
  Info
} from 'lucide-react';
import {
  DEFAULT_PREFIX_CODES,
  DEFAULT_SETTINGS,
  saveSettings,
  loadLocalDatabase,
  clearLocalDatabase
} from '../utils/storage';

interface SettingsViewProps {
  settings: AppSettings;
  onSaveSettings: (newSettings: AppSettings) => void;
  openGuideModal: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  openGuideModal,
}) => {
  const [formState, setFormState] = useState<AppSettings>({ ...settings });
  const [localDbEntries, setLocalDbEntries] = useState<LocalDatabaseEntry[]>(loadLocalDatabase());

  // Sync internal state when parent settings prop updates
  useEffect(() => {
    setFormState({ ...settings });
    setLocalDbEntries(loadLocalDatabase());
  }, [settings]);
  
  // Local state for adding a new prefix
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newIsDefault, setNewIsDefault] = useState(false);
  const [addFeedback, setAddFeedback] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  // Connection testing state
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Save feedback state
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleAddPrefix = (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
    }
    setAddError(null);
    setAddFeedback(null);

    const trimmedCode = newCode.trim();
    if (!trimmedCode) {
      setAddError('Mohon isi angka / karakter kode awal (misal: 2, 3, 5, atau A).');
      return;
    }

    // Check if code already exists
    const existing = formState.prefixCodes.find(p => p.code.toLowerCase() === trimmedCode.toLowerCase());
    if (existing) {
      setAddError(`Kode "${trimmedCode}" sudah ada di dalam database (${existing.label}).`);
      return;
    }

    const trimmedLabel = newLabel.trim() || `Kode ${trimmedCode}`;
    
    let updatedPrefixes = [...formState.prefixCodes];

    if (newIsDefault) {
      updatedPrefixes = updatedPrefixes.map(p => ({ ...p, isDefault: false }));
    }

    const newItem: PrefixCode = {
      id: Date.now().toString(),
      code: trimmedCode,
      label: trimmedLabel,
      isDefault: newIsDefault || updatedPrefixes.length === 0,
    };

    updatedPrefixes.push(newItem);

    const newSettings: AppSettings = {
      ...formState,
      prefixCodes: updatedPrefixes,
      defaultUseRawEnNo: newIsDefault ? false : formState.defaultUseRawEnNo,
    };
    setFormState(newSettings);
    onSaveSettings(newSettings);
    saveSettings(newSettings);

    setNewCode('');
    setNewLabel('');
    setNewIsDefault(false);
    setAddFeedback(`Kode [${trimmedCode}] - "${trimmedLabel}" berhasil ditambahkan ke Database Lokal!`);
    setTimeout(() => setAddFeedback(null), 3500);
  };

  const handleDeletePrefix = (id: string) => {
    if (formState.prefixCodes.length <= 1) {
      alert('Minimal harus ada 1 kode awal absensi.');
      return;
    }
    const updated = formState.prefixCodes.filter(p => p.id !== id);
    if (!updated.some(p => p.isDefault)) {
      updated[0].isDefault = true;
    }
    const newSettings: AppSettings = { ...formState, prefixCodes: updated };
    setFormState(newSettings);
    onSaveSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleSetDefaultPrefix = (id: string) => {
    const updated = formState.prefixCodes.map(p => ({
      ...p,
      isDefault: p.id === id,
    }));
    const newSettings: AppSettings = {
      ...formState,
      prefixCodes: updated,
      defaultUseRawEnNo: false,
    };
    setFormState(newSettings);
    onSaveSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleSetDefaultRawEnNo = () => {
    const newSettings: AppSettings = {
      ...formState,
      defaultUseRawEnNo: true,
    };
    setFormState(newSettings);
    onSaveSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleTestConnection = async () => {
    if (!formState.appsScriptUrl) {
      setTestResult({
        success: false,
        message: 'Silakan isi URL Google Apps Script terlebih dahulu atau gunakan penyimpanan Database Lokal.',
      });
      return;
    }
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await testAppsScriptConnection(formState.appsScriptUrl, formState.sheetName);
      setTestResult(res);
    } catch (e: unknown) {
      setTestResult({
        success: false,
        message: `Koneksi gagal: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveAll = () => {
    onSaveSettings(formState);
    saveSettings(formState);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleResetDefaults = () => {
    if (confirm('Kembalikan semua pengaturan ke setelan awal pabrik?')) {
      setFormState({ ...DEFAULT_SETTINGS });
      onSaveSettings(DEFAULT_SETTINGS);
      saveSettings(DEFAULT_SETTINGS);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    }
  };

  const handleClearLocalDb = () => {
    if (confirm('Hapus seluruh riwayat data absensi yang tersimpan di Database Lokal?')) {
      clearLocalDatabase();
      setLocalDbEntries([]);
    }
  };

  const totalStoredRows = localDbEntries.reduce((acc, e) => acc + e.rowCount, 0);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      
      {/* Top Header Bar */}
      <div className="bg-white border border-slate-200 p-4 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div>
          <h2 className="text-xs font-black uppercase tracking-[0.2em] text-slate-800">
            Pengaturan Aplikasi &amp; Database
          </h2>
          <p className="text-[11px] text-slate-500 font-mono mt-0.5">
            Penyimpanan Database Lokal &bull; Integrasi Google Apps Script &bull; Inisial Kode Absensi
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={handleResetDefaults}
            className="flex items-center space-x-1 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Awal</span>
          </button>
          <button
            onClick={handleSaveAll}
            className={`flex items-center space-x-1.5 px-4 py-1.5 text-xs font-black uppercase tracking-wider rounded transition-all shadow-md cursor-pointer ${
              savedSuccess
                ? 'bg-emerald-600 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20'
            }`}
          >
            {savedSuccess ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Tersimpan di Database Lokal</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Pengaturan</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* DATABASE LOKAL STATUS BANNER */}
      <div className="bg-white border-2 border-slate-200 p-4 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start space-x-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Penyimpanan Database Lokal (Offline-First)
              </h3>
              <span className="text-[9px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded uppercase">
                Aktif &amp; Siap
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Semua pengaturan kode inisial, konfigurasi delimiter, dan data konversi <strong>selalu tersimpan aman secara otomatis di Database Lokal</strong> perangkat Anda.
            </p>
            <p className="text-[11px] text-slate-400 font-mono mt-1">
              Data tersimpan saat ini: <strong className="text-slate-700">{localDbEntries.length} berkas batch</strong> ({totalStoredRows} baris absensi) &bull; Kode inisial: <strong className="text-slate-700">{formState.prefixCodes.length} kode</strong>
            </p>
          </div>
        </div>

        {localDbEntries.length > 0 && (
          <button
            type="button"
            onClick={handleClearLocalDb}
            className="px-3 py-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded transition-colors uppercase tracking-wider shrink-0 cursor-pointer"
          >
            Bersihkan Database Lokal
          </button>
        )}
      </div>

      {/* TWO-COLUMN GEOMETRIC SETTINGS LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* LEFT COLUMN: Google Apps Script Config (6 cols) */}
        <section className="lg:col-span-6 bg-white border border-slate-200 p-5 sm:p-6 rounded flex flex-col gap-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
              1. Setting Google AppScript (Google Sheets)
            </h3>
            <button
              onClick={openGuideModal}
              className="text-[10px] font-bold text-blue-600 hover:text-blue-800 uppercase tracking-wider flex items-center space-x-1 cursor-pointer"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Panduan Script</span>
            </button>
          </div>

          {!formState.appsScriptUrl && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900 flex items-start space-x-2">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold">Mode Database Lokal:</strong> Jika URL Apps Script belum diisi, aplikasi akan menggunakan Database Lokal perangkat untuk menyimpan data absensi Anda secara aman.
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1 uppercase tracking-wider">
              URL Web App Google Apps Script (Opsional)
            </label>
            <input
              type="url"
              value={formState.appsScriptUrl}
              onChange={(e) => setFormState({ ...formState, appsScriptUrl: e.target.value })}
              placeholder="https://script.google.com/macros/s/AKfycby.../exec"
              className="w-full text-xs sm:text-sm font-mono p-3 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:ring-1 focus:ring-blue-500 outline-none truncate"
            />
            <p className="text-[10px] text-slate-500 mt-1 font-mono">
              Deploy Google Apps Script dengan opsi access: <strong className="text-slate-800">"Anyone"</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Nama Tab Sheet
              </label>
              <input
                type="text"
                value={formState.sheetName}
                onChange={(e) => setFormState({ ...formState, sheetName: e.target.value })}
                placeholder="DataAbsensi"
                className="w-full text-xs sm:text-sm font-mono p-2.5 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:ring-1 focus:ring-blue-500 outline-none"
              />
            </div>

            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting || !formState.appsScriptUrl}
                className="w-full h-[38px] bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white rounded text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-2 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                <span>{isTesting ? 'Menguji...' : 'Uji Koneksi Sheets'}</span>
              </button>
            </div>
          </div>

          {testResult && (
            <div
              className={`p-3 rounded border text-xs flex items-start space-x-2.5 transition-all ${
                testResult.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {testResult.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-bold">{testResult.success ? 'Koneksi Berhasil!' : 'Koneksi Gagal'}</p>
                <p className="text-[11px] mt-0.5 font-mono">{testResult.message}</p>
              </div>
            </div>
          )}

          <div className="mt-auto p-3.5 bg-blue-50 border border-blue-100 rounded-lg">
            <p className="text-[11px] text-blue-800 leading-relaxed font-medium">
              Data hasil konversi dapat disimpan langsung ke Google Sheets Anda hanya dengan satu klik pada tombol <strong>"Sync Sheets"</strong> di menu Transaksi.
            </p>
          </div>
        </section>

        {/* RIGHT COLUMN: Initial Codes Database (6 cols) */}
        <section className="lg:col-span-6 bg-white border border-slate-200 p-5 sm:p-6 rounded flex flex-col gap-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
              2. Setting Kode Awal Nomor Absensi (Inisial)
            </h3>
            <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
              {formState.prefixCodes.length} TERDAFTAR
            </span>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1 uppercase tracking-wider">
              Daftar Kode Awal Pengganti Digit Pertama EnNo
            </label>
            
            {/* Geometric Database Box */}
            <div className="border border-slate-200 rounded overflow-hidden">
              <div className="max-h-52 overflow-y-auto divide-y divide-slate-200 bg-slate-50">
                {formState.prefixCodes.map((item) => {
                  const isActiveDefault = !formState.defaultUseRawEnNo && Boolean(item.isDefault);
                  return (
                    <div
                      key={item.id}
                      className={`p-3 flex justify-between items-center transition-colors ${
                        isActiveDefault ? 'bg-blue-50/70 border-l-4 border-l-blue-600' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5">
                        <span className="w-7 h-7 rounded bg-[#0F172A] text-emerald-400 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                          {item.code}
                        </span>
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span className="text-xs font-bold text-slate-800">{item.label}</span>
                            {isActiveDefault && (
                              <span className="text-[9px] font-bold bg-blue-600 text-white px-1.5 py-0.2 rounded uppercase">
                                Utama / Default
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-slate-500">
                            Contoh: 45 / 000000045 &rarr; <span className="text-blue-600 font-bold">{item.code}00000045</span> (9 digit)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5">
                        {!isActiveDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultPrefix(item.id)}
                            className="text-[10px] font-bold text-slate-600 hover:text-blue-700 px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-blue-50 transition-colors uppercase cursor-pointer"
                            title="Jadikan pilihan utama saat buka transaksi"
                          >
                            Pilih Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeletePrefix(item.id)}
                          className="text-slate-400 hover:text-rose-600 p-1.5 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Hapus kode"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Built-in As-Is Option (Tanpa Awalan) */}
                <div
                  className={`p-3 flex justify-between items-center transition-colors ${
                    formState.defaultUseRawEnNo ? 'bg-emerald-50/80 border-l-4 border-l-emerald-600' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <span className="w-7 h-7 rounded bg-emerald-700 text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      =
                    </span>
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs font-bold text-slate-800">Tanpa Awalan (Apa Adanya)</span>
                        {formState.defaultUseRawEnNo ? (
                          <span className="text-[9px] font-bold bg-emerald-600 text-white px-1.5 py-0.2 rounded uppercase">
                            Utama / Default
                          </span>
                        ) : (
                          <span className="text-[9px] font-mono bg-slate-200 text-slate-600 px-1.5 py-0.2 rounded uppercase">
                            Bawaan Sistem
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">
                        Contoh: 45 &rarr; <span className="text-emerald-700 font-bold">45</span> &bull; 000000045 &rarr; <span className="text-emerald-700 font-bold">000000045</span> (Sesuai file .txt)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    {!formState.defaultUseRawEnNo && (
                      <button
                        type="button"
                        onClick={handleSetDefaultRawEnNo}
                        className="text-[10px] font-bold text-slate-600 hover:text-emerald-700 px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-emerald-50 transition-colors uppercase cursor-pointer"
                        title="Jadikan mode Apa Adanya sebagai pilihan utama"
                      >
                        Pilih Default
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Form Tambah Kode Inisial Baru */}
              <div className="p-3.5 bg-slate-100 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                  <span className="flex items-center space-x-1">
                    <Plus className="w-3.5 h-3.5 text-blue-600" />
                    <span>Tambah Kode Awal Baru</span>
                  </span>
                  <label className="flex items-center space-x-1 text-[10px] font-normal text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newIsDefault}
                      onChange={(e) => setNewIsDefault(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>Jadikan default</span>
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => {
                      setNewCode(e.target.value);
                      setAddError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddPrefix();
                      }
                    }}
                    placeholder="Kode (e.g. 3, 5, 9, K)"
                    className="w-full sm:w-28 text-xs font-mono font-bold p-2.5 bg-white border border-slate-300 rounded outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddPrefix();
                      }
                    }}
                    placeholder="Keterangan / Divisi (misal: Cabang 2)"
                    className="flex-1 text-xs p-2.5 bg-white border border-slate-300 rounded outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddPrefix()}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-xs font-black rounded uppercase tracking-wider transition-colors cursor-pointer shrink-0 shadow-sm flex items-center justify-center space-x-1"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Inisial</span>
                  </button>
                </div>

                {/* Feedback messages */}
                {addError && (
                  <p className="text-[11px] font-medium text-rose-600 flex items-center space-x-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{addError}</span>
                  </p>
                )}
                {addFeedback && (
                  <p className="text-[11px] font-bold text-emerald-700 flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{addFeedback}</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Delimiter & Tag Defaults */}
          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">
              3. Default Pemisah Baris (Delimiter)
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const updated: AppSettings = { ...formState, defaultDelimiter: ',' };
                  setFormState(updated);
                  onSaveSettings(updated);
                  saveSettings(updated);
                }}
                className={`p-2.5 rounded text-xs font-bold uppercase transition-all cursor-pointer ${
                  formState.defaultDelimiter === ','
                    ? 'border-2 border-blue-600 text-blue-600 bg-blue-50 shadow-xs'
                    : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                Koma ( , ) &bull; Header ,,x
              </button>
              <button
                type="button"
                onClick={() => {
                  const updated: AppSettings = { ...formState, defaultDelimiter: ';' };
                  setFormState(updated);
                  onSaveSettings(updated);
                  saveSettings(updated);
                }}
                className={`p-2.5 rounded text-xs font-bold uppercase transition-all cursor-pointer ${
                  formState.defaultDelimiter === ';'
                    ? 'border-2 border-blue-600 text-blue-600 bg-blue-50 shadow-xs'
                    : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                Titik Koma ( ; ) &bull; Header ;;x
              </button>
            </div>
          </div>

          {/* Default Date Separator Defaults (- or /) */}
          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">
              4. Default Pemisah Karakter Tanggal (Date Separator)
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const updated: AppSettings = { ...formState, defaultDateSeparator: '/' };
                  setFormState(updated);
                  onSaveSettings(updated);
                  saveSettings(updated);
                }}
                className={`p-2.5 rounded text-xs font-bold uppercase transition-all cursor-pointer flex flex-col items-center justify-center ${
                  (formState.defaultDateSeparator || '/') === '/'
                    ? 'border-2 border-emerald-600 text-emerald-700 bg-emerald-50 shadow-xs'
                    : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <span>Garis Miring ( / )</span>
                <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5 lowercase">contoh: 2025/05/12</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const updated: AppSettings = { ...formState, defaultDateSeparator: '-' };
                  setFormState(updated);
                  onSaveSettings(updated);
                  saveSettings(updated);
                }}
                className={`p-2.5 rounded text-xs font-bold uppercase transition-all cursor-pointer flex flex-col items-center justify-center ${
                  formState.defaultDateSeparator === '-'
                    ? 'border-2 border-emerald-600 text-emerald-700 bg-emerald-50 shadow-xs'
                    : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <span>Strip / Minus ( - )</span>
                <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5 lowercase">contoh: 2025-05-12</span>
              </button>
            </div>
            <p className="text-[10px] text-slate-400 font-mono mt-1.5">
              Pilihan karakter pemisah tanggal ini akan menjadi nilai bawaan saat membuka halaman konversi absensi.
            </p>
          </div>

          {/* Default Line Ending Defaults (\r\n or \n) */}
          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">
              5. Default Tanda Enter / Line Break Akhir Baris
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const updated: AppSettings = { ...formState, defaultLineEnding: '\r\n' };
                  setFormState(updated);
                  onSaveSettings(updated);
                  saveSettings(updated);
                }}
                className={`p-2.5 rounded text-xs font-bold uppercase transition-all cursor-pointer flex flex-col items-center justify-center ${
                  (formState.defaultLineEnding || '\r\n') === '\r\n'
                    ? 'border-2 border-indigo-600 text-indigo-700 bg-indigo-50 shadow-xs'
                    : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <span>Windows CRLF (\r\n)</span>
                <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5 lowercase font-semibold">Rekomendasi (Mesin Absensi &amp; Excel)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const updated: AppSettings = { ...formState, defaultLineEnding: '\n' };
                  setFormState(updated);
                  onSaveSettings(updated);
                  saveSettings(updated);
                }}
                className={`p-2.5 rounded text-xs font-bold uppercase transition-all cursor-pointer flex flex-col items-center justify-center ${
                  formState.defaultLineEnding === '\n'
                    ? 'border-2 border-indigo-600 text-indigo-700 bg-indigo-50 shadow-xs'
                    : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <span>Unix LF (\n)</span>
                <span className="text-[10px] font-mono font-normal opacity-80 mt-0.5 lowercase">Standar Linux / Mac</span>
              </button>
            </div>
            <p className="text-[10px] text-slate-400 font-mono mt-1.5">
              Setiap baris data dalam berkas .csv otomatis diakhiri tanda Enter (Line Break) agar selalu terbaca baris per baris secara tepat oleh software mesin absensi.
            </p>
          </div>
        </section>

      </div>
    </div>
  );
};

import { AppSettings, ConversionHistoryItem, LocalDatabaseEntry, PrefixCode, RawAttendanceRow } from '../types';

const SETTINGS_KEY = 'txt2csv_settings_v1';
const HISTORY_KEY = 'txt2csv_history_v1';
const LOCAL_DB_KEY = 'txt2csv_local_db_v1';

export const DEFAULT_PREFIX_CODES: PrefixCode[] = [
  { id: '1', code: '2', label: 'Kode 2 (Contoh: Kantor Pusat)', isDefault: true },
  { id: '2', code: '1', label: 'Kode 1 (Contoh: Pabrik / Shift 1)', isDefault: false },
  { id: '3', code: '3', label: 'Kode 3 (Contoh: Cabang)', isDefault: false },
  { id: '4', code: '0', label: 'Kode 0 (Kode Bawaan Mesin)', isDefault: false },
];

export const DEFAULT_SETTINGS: AppSettings = {
  appsScriptUrl: '',
  sheetName: 'DataAbsensi',
  prefixCodes: DEFAULT_PREFIX_CODES,
  defaultUseRawEnNo: false,
  defaultDelimiter: ',',
  defaultDateSeparator: '/',
  defaultLineEnding: '\r\n',
  customHeaderPrefix: 'x',
  defaultOutputName: 'absensi_hasil.csv',
  lastUpdated: new Date().toISOString(),
};

/**
 * Loads settings from browser LocalStorage
 */
export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      defaultUseRawEnNo: Boolean(parsed.defaultUseRawEnNo),
      defaultDateSeparator: parsed.defaultDateSeparator === '-' ? '-' : '/',
      defaultLineEnding: parsed.defaultLineEnding === '\n' ? '\n' : '\r\n',
      prefixCodes: Array.isArray(parsed.prefixCodes) && parsed.prefixCodes.length > 0
        ? parsed.prefixCodes
        : DEFAULT_PREFIX_CODES,
    };
  } catch (e) {
    console.error('Error loading settings from localStorage:', e);
    return DEFAULT_SETTINGS;
  }
}

/**
 * Persists settings to browser LocalStorage
 */
export function saveSettings(settings: AppSettings): void {
  try {
    const toSave: AppSettings = {
      ...settings,
      lastUpdated: new Date().toISOString(),
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(toSave));
  } catch (e) {
    console.error('Error saving settings to localStorage:', e);
  }
}

/**
 * Loads conversion history audit logs
 */
export function loadHistory(): ConversionHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading history:', e);
    return [];
  }
}

/**
 * Saves a single conversion audit record
 */
export function saveHistoryItem(item: ConversionHistoryItem): void {
  try {
    const current = loadHistory();
    // Keep max 50 items
    const updated = [item, ...current.filter(i => i.id !== item.id)].slice(0, 50);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Error saving history item:', e);
  }
}

export function updateHistoryItem(id: string, updates: Partial<ConversionHistoryItem>): void {
  try {
    const current = loadHistory();
    const updated = current.map(item => item.id === id ? { ...item, ...updates } : item);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Error updating history item:', e);
  }
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch (e) {
    console.error('Error clearing history:', e);
  }
}

/**
 * Local Database Storage for converted attendance rows
 * (Used when user hasn't configured Google Apps Script or for offline archiving)
 */
export function loadLocalDatabase(): LocalDatabaseEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading local database:', e);
    return [];
  }
}

export function saveToLocalDatabase(
  records: RawAttendanceRow[],
  meta: {
    sourceFile: string;
    prefixUsed: string;
    delimiter: ',' | ';';
    dateSeparator?: '-' | '/';
    lineEnding?: '\r\n' | '\n';
    filterApplied?: string;
  }
): { success: boolean; totalStored: number; message: string } {
  try {
    const currentDb = loadLocalDatabase();
    const newEntry: LocalDatabaseEntry = {
      id: Date.now().toString(),
      savedAt: new Date().toISOString(),
      sourceFile: meta.sourceFile,
      prefixUsed: meta.prefixUsed,
      delimiter: meta.delimiter,
      dateSeparator: meta.dateSeparator,
      lineEnding: meta.lineEnding,
      rowCount: records.length,
      filterApplied: meta.filterApplied,
      records: records,
    };

    const updated = [newEntry, ...currentDb].slice(0, 30); // Keep last 30 batches
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(updated));

    const totalRowsInDb = updated.reduce((acc, entry) => acc + entry.rowCount, 0);

    return {
      success: true,
      totalStored: totalRowsInDb,
      message: `Berhasil menyimpan ${records.length} data absensi ke Database Lokal perangkat. (Total database: ${totalRowsInDb} baris).`,
    };
  } catch (e) {
    console.error('Error saving to local database:', e);
    return {
      success: false,
      totalStored: 0,
      message: `Gagal menyimpan ke database lokal: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}

export function clearLocalDatabase(): void {
  try {
    localStorage.removeItem(LOCAL_DB_KEY);
  } catch (e) {
    console.error('Error clearing local database:', e);
  }
}

import { AppSettings, ConversionHistoryItem, PrefixCode } from '../types';

const SETTINGS_KEY = 'txt2csv_settings_v1';
const HISTORY_KEY = 'txt2csv_history_v1';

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
  defaultDelimiter: ',',
  customHeaderPrefix: 'x',
  defaultOutputName: 'absensi_hasil.csv',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      prefixCodes: Array.isArray(parsed.prefixCodes) && parsed.prefixCodes.length > 0
        ? parsed.prefixCodes
        : DEFAULT_PREFIX_CODES,
    };
  } catch (e) {
    console.error('Error loading settings from localStorage:', e);
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Error saving settings to localStorage:', e);
  }
}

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

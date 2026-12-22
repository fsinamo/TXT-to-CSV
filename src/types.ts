export interface PrefixCode {
  id: string;
  code: string;
  label: string;
  isDefault?: boolean;
}

export interface AppSettings {
  appsScriptUrl: string;
  sheetName: string;
  prefixCodes: PrefixCode[];
  defaultUseRawEnNo?: boolean; // Jika true, EnNo diambil apa adanya tanpa tambahan awalan
  defaultDelimiter: ',' | ';';
  defaultDateSeparator: '-' | '/'; // Pemisah tanggal e.g. "-" (YYYY-MM-DD) atau "/" (YYYY/MM/DD)
  defaultLineEnding?: '\r\n' | '\n'; // Tanda enter / line break akhir baris: "\r\n" (Windows CRLF) atau "\n" (Unix LF)
  customHeaderPrefix: string; // e.g. "x" to produce ",,x" or ";;x"
  defaultOutputName: string;
  lastUpdated?: string;
}

export interface DateFilterSelection {
  enabled: boolean;
  selectedDateKeys: string[]; // List of specific 'YYYY-MM-DD' dates selected
  selectedYears?: string[];
  selectedMonths?: string[];
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
}

export interface EnNoFilterSelection {
  enabled: boolean; // false = semua nomor absen, true = nomor absen tertentu saja
  selectedEnNos: string[]; // List of raw 'enNo' strings selected (trimmed)
}

export interface DetectedColumn {
  id: string; // unique id e.g. "enNo", "dateTime", "name", "col_0", "col_1"
  index: number; // 0-based position in source line
  label: string; // display name e.g. "EnNo / PIN", "DateTime", "Name", "Kolom 1"
  originalHeader: string; // header text found in raw file
  sampleValue: string; // sample data value
  role: 'enNo' | 'dateTime' | 'name' | 'no' | 'mchn' | 'mode' | 'ioMd' | 'other';
  selected: boolean; // included in output CSV
}

export interface ColumnFilterConfig {
  inputDelimiter: 'auto' | 'tab' | 'multispace' | 'comma' | 'semicolon' | 'pipe';
  hasHeaderRow: boolean;
  enNoColumnId: string;
  dateTimeColumnId: string;
  selectedColumnIds: string[]; // IDs of columns included in the CSV output in order
}

export interface RawAttendanceRow {
  lineNumber: number;
  no?: string;
  mchn?: string;
  enNo: string;
  name?: string;
  mode?: string;
  ioMd?: string;
  dateTime: string;
  convertedEnNo: string;
  normalizedDateTime: string;
  csvLine: string;
  isValid: boolean;
  errorMessage?: string;
  dateKey?: string; // e.g. "2025-05-12" for date filtering
  year?: string;    // "2025"
  month?: string;   // "05"
  day?: string;     // "12"
  rawColumns?: string[]; // All detected column values from raw line
  extractedValues?: Record<string, string>; // Map of colId -> formatted value
}

export interface ConversionResult {
  headerLine: string;
  totalLines: number;
  validCount: number;
  errorCount: number;
  totalUnfilteredValidCount: number;
  isFilteredByDate: boolean;
  isFilteredByEnNo: boolean;
  rows: RawAttendanceRow[];
  csvContent: string;
  convertedAt: string;
  originalFileName: string;
  outputFileName: string;
  delimiter: ',' | ';';
  dateSeparator: '-' | '/';
  lineEnding?: '\r\n' | '\n';
  prefixUsed: string;
  detectedColumns: DetectedColumn[];
  selectedColumnIds: string[];
  availableDates: {
    dateKey: string;
    displayDate: string;
    year: string;
    month: string;
    day: string;
    count: number;
  }[];
  availableEnNos: {
    enNo: string;
    convertedEnNo: string;
    name?: string;
    count: number;
  }[];
}

export interface LocalDatabaseEntry {
  id: string;
  savedAt: string;
  sourceFile: string;
  prefixUsed: string;
  delimiter: ',' | ';';
  dateSeparator?: '-' | '/';
  lineEnding?: '\r\n' | '\n';
  rowCount: number;
  filterApplied?: string;
  records: RawAttendanceRow[];
}

export interface ConversionHistoryItem {
  id: string;
  timestamp: string;
  originalFileName: string;
  outputFileName: string;
  prefixCode: string;
  delimiter: ',' | ';';
  dateSeparator?: '-' | '/';
  lineEnding?: '\r\n' | '\n';
  rowCount: number;
  csvContent: string;
  syncedToSheets: boolean;
  syncedAt?: string;
  filterApplied?: string;
  savedToLocalDb?: boolean;
}

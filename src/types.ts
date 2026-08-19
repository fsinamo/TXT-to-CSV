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
  defaultDelimiter: ',' | ';';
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
}

export interface ConversionResult {
  headerLine: string;
  totalLines: number;
  validCount: number;
  errorCount: number;
  totalUnfilteredValidCount: number;
  isFilteredByDate: boolean;
  rows: RawAttendanceRow[];
  csvContent: string;
  convertedAt: string;
  originalFileName: string;
  outputFileName: string;
  delimiter: ',' | ';';
  prefixUsed: string;
  availableDates: {
    dateKey: string;
    displayDate: string;
    year: string;
    month: string;
    day: string;
    count: number;
  }[];
}

export interface LocalDatabaseEntry {
  id: string;
  savedAt: string;
  sourceFile: string;
  prefixUsed: string;
  delimiter: ',' | ';';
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
  rowCount: number;
  csvContent: string;
  syncedToSheets: boolean;
  syncedAt?: string;
  filterApplied?: string;
  savedToLocalDb?: boolean;
}

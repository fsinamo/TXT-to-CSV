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
}

export interface ConversionResult {
  headerLine: string;
  totalLines: number;
  validCount: number;
  errorCount: number;
  rows: RawAttendanceRow[];
  csvContent: string;
  convertedAt: string;
  originalFileName: string;
  outputFileName: string;
  delimiter: ',' | ';';
  prefixUsed: string;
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
}

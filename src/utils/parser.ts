import {
  ConversionResult,
  RawAttendanceRow,
  DateFilterSelection,
  EnNoFilterSelection,
  ColumnFilterConfig,
  DetectedColumn
} from '../types';

export interface ParseOptions {
  prefixCode: string;
  delimiter: ',' | ';';
  dateSeparator?: '-' | '/'; // Pemisah tanggal: "-" atau "/"
  lineEnding?: '\r\n' | '\n'; // Pemisah akhir baris / enter: "\r\n" (Windows CRLF) atau "\n" (Unix LF)
  headerTag?: string; // e.g. "x" to produce ",,x" or custom header
  customHeaderFull?: string;
  originalFileName?: string;
  outputFileName?: string;
  dateFilter?: DateFilterSelection;
  enNoFilter?: EnNoFilterSelection;
  columnFilter?: ColumnFilterConfig;
}

export interface ParsedDateInfo {
  raw: string;
  dateKey: string; // "YYYY-MM-DD"
  year: string;    // "2025"
  month: string;   // "05"
  day: string;     // "12"
  displayDate: string; // e.g. "12/05/2025" or "12-05-2025"
}

export const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

// Common attendance field name patterns for auto-detection
const HEADER_PATTERNS: Record<string, RegExp> = {
  enNo: /^(enno|pin|userid|user_id|id_absen|badgenumber|cardno|nik|no_induk|id)$/i,
  dateTime: /^(datetime|date_time|waktu|timestamp|logtime|checktime)$/i,
  date: /^(date|tanggal|tgl)$/i,
  time: /^(time|jam|pukul)$/i,
  name: /^(name|nama|employee_name|nama_karyawan)$/i,
  no: /^(no|nomor|seq|urutan)$/i,
  mchn: /^(mchn|machine|mesin|device|terminal|machineno)$/i,
  mode: /^(mode|verifymode|verify|tipe)$/i,
  ioMd: /^(iomd|iomode|in_out|status|inout|inoutmode)$/i,
};

/**
 * Extracts normalized YYYY-MM-DD components from varied date strings
 * (e.g. "2025/05/12 15:47:14", "2025-5-12", "12/05/2025", "12-05-2025 08:00:00")
 */
export function extractDateInfo(dtStr: string, dateSeparator: string = '/'): ParsedDateInfo | null {
  if (!dtStr) return null;
  const clean = dtStr.trim();
  
  // Format 1: YYYY/MM/DD or YYYY-MM-DD
  const ymdMatch = clean.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    return {
      raw: clean,
      dateKey: `${year}-${month}-${day}`,
      year,
      month,
      day,
      displayDate: `${day}${dateSeparator}${month}${dateSeparator}${year}`,
    };
  }

  // Format 2: DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = clean.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return {
      raw: clean,
      dateKey: `${year}-${month}-${day}`,
      year,
      month,
      day,
      displayDate: `${day}${dateSeparator}${month}${dateSeparator}${year}`,
    };
  }

  return null;
}

/**
 * Normalizes extra whitespace while preserving date-time structure,
 * and formats the date separator with the chosen '-' or '/' character.
 * e.g. "2025/05/12   15:47:14" with '-' -> "2025-05-12 15:47:14"
 * e.g. "2025-05-12 15:47:14" with '/' -> "2025/05/12 15:47:14"
 */
export function normalizeDateTime(dtStr: string, dateSeparator?: string): string {
  if (!dtStr) return '';
  let clean = dtStr.trim().replace(/\s+/g, ' ');
  if (!dateSeparator) return clean;

  // Format 1: YYYY[-/]MM[-/]DD [HH:mm:ss]
  if (/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/.test(clean)) {
    clean = clean.replace(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/, (_, y, m, d) => {
      return `${y}${dateSeparator}${m.padStart(2, '0')}${dateSeparator}${d.padStart(2, '0')}`;
    });
  }
  // Format 2: DD[-/]MM[-/]YYYY [HH:mm:ss]
  else if (/\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b/.test(clean)) {
    clean = clean.replace(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/, (_, d, m, y) => {
      return `${d.padStart(2, '0')}${dateSeparator}${m.padStart(2, '0')}${dateSeparator}${y}`;
    });
  }

  return clean;
}

export const NO_PREFIX_CODE = '__NONE__';

export function isNoPrefix(prefixCode?: string): boolean {
  return prefixCode === NO_PREFIX_CODE || prefixCode === '';
}

/**
 * Replaces the first character of EnNo with the chosen prefix code,
 * and ensures that the total length is always exactly targetDigits (default: 9),
 * even if the source EnNo in the .txt file has fewer than 9 digits.
 *
 * If prefixCode is NO_PREFIX_CODE ('__NONE__') or empty string '',
 * returns the EnNo completely as-is without any prefix or zero-padding.
 *
 * Examples with prefix "2" and targetDigits 9:
 * - "000000045" (9 digits) -> "200000045"
 * - "45"        (2 digits) -> "200000045"
 * - "0045"      (4 digits) -> "200000045"
 * - "12345"     (5 digits) -> "200012345"
 * - "1"         (1 digit)  -> "200000001"
 */
export function convertEnNo(enNo: string, prefixCode: string, targetDigits: number = 9): string {
  const cleanEnNo = (enNo || '').trim();
  if (isNoPrefix(prefixCode)) {
    return cleanEnNo;
  }

  const prefix = prefixCode !== undefined ? String(prefixCode).trim() : '';

  if (!cleanEnNo) {
    if (!prefix) return '0'.repeat(targetDigits);
    return prefix + '0'.repeat(Math.max(0, targetDigits - prefix.length));
  }

  // If the raw enNo is shorter than targetDigits, pad with leading zeros first
  let paddedEnNo = cleanEnNo;
  if (paddedEnNo.length < targetDigits) {
    paddedEnNo = paddedEnNo.padStart(targetDigits, '0');
  }

  if (!prefix) {
    return paddedEnNo;
  }

  // Replace the first character(s) with the prefixCode while keeping total length at targetDigits
  // E.g. for prefix="2" (length 1) and targetDigits=9:
  // paddedEnNo="000000045" -> substring(prefix.length) is "00000045" (length 8)
  // Result: "2" + "00000045" = "200000045" (length 9)
  const remainingPart = paddedEnNo.substring(prefix.length);
  return prefix + remainingPart;
}

/**
 * Splits a text line into column values based on chosen input delimiter strategy
 */
export function splitLineTokens(
  line: string,
  inputDelimiter: 'auto' | 'tab' | 'multispace' | 'comma' | 'semicolon' | 'pipe' = 'auto'
): string[] {
  const trimmed = line.trim();
  if (!trimmed) return [];

  if (inputDelimiter === 'tab' || (inputDelimiter === 'auto' && line.includes('\t'))) {
    return line.split('\t').map(s => s.trim());
  }

  if (inputDelimiter === 'comma' || (inputDelimiter === 'auto' && line.includes(',') && !line.includes('\t'))) {
    return line.split(',').map(s => s.trim());
  }

  if (inputDelimiter === 'semicolon' || (inputDelimiter === 'auto' && line.includes(';') && !line.includes('\t'))) {
    return line.split(';').map(s => s.trim());
  }

  if (inputDelimiter === 'pipe' || (inputDelimiter === 'auto' && line.includes('|'))) {
    return line.split('|').map(s => s.trim());
  }

  // Multi-space splitting (2 or more spaces)
  if (inputDelimiter === 'multispace' || /\s{2,}/.test(trimmed)) {
    return trimmed.split(/\s{2,}/).map(s => s.trim()).filter(Boolean);
  }

  // Single space fallback
  return trimmed.split(/\s+/).map(s => s.trim()).filter(Boolean);
}

/**
 * Checks if line is likely a header row
 */
export function checkIsHeaderRow(tokens: string[]): boolean {
  if (tokens.length === 0) return false;
  const joined = tokens.join(' ').toLowerCase();
  return (
    joined.includes('enno') ||
    joined.includes('pin') ||
    joined.includes('datetime') ||
    joined.includes('date') ||
    joined.includes('name') ||
    joined.includes('nama') ||
    joined.includes('mchn') ||
    joined.includes('iomd') ||
    joined.includes('userid')
  );
}

/**
 * Automatically inspects the raw text and discovers column layout
 */
export function detectFileStructure(
  rawText: string,
  preferredDelimiter: 'auto' | 'tab' | 'multispace' | 'comma' | 'semicolon' | 'pipe' = 'auto'
): {
  detectedColumns: DetectedColumn[];
  hasHeader: boolean;
  defaultEnNoId: string;
  defaultDateTimeId: string;
  defaultSelectedIds: string[];
} {
  const lines = rawText.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length === 0) {
    return {
      detectedColumns: [],
      hasHeader: false,
      defaultEnNoId: 'enNo',
      defaultDateTimeId: 'dateTime',
      defaultSelectedIds: ['enNo', 'dateTime'],
    };
  }

  // Sample the first few lines
  const firstLineTokens = splitLineTokens(lines[0], preferredDelimiter);
  const isHeader = checkIsHeaderRow(firstLineTokens);

  const sampleDataTokens = isHeader && lines.length > 1
    ? splitLineTokens(lines[1], preferredDelimiter)
    : firstLineTokens;

  const columnCount = Math.max(firstLineTokens.length, sampleDataTokens.length);
  const detectedColumns: DetectedColumn[] = [];

  let foundEnNoId = '';
  let foundDateTimeId = '';

  const dateTimeRegex = /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})\s+(\d{1,2}:\d{2}(?::\d{2})?)/;
  const dateOnlyRegex = /^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})$/;
  const timeOnlyRegex = /^(\d{1,2}:\d{2}(?::\d{2})?)$/;

  for (let i = 0; i < columnCount; i++) {
    const rawHeader = isHeader ? (firstLineTokens[i] || '').trim() : '';
    const sampleVal = (sampleDataTokens[i] || '').trim();
    const cleanHeader = rawHeader.toLowerCase().replace(/[^a-z0-9]/g, '');

    let role: DetectedColumn['role'] = 'other';
    let label = `Kolom ${i + 1}`;

    if (rawHeader) {
      label = rawHeader;
    }

    // Role detection based on header name
    if (HEADER_PATTERNS.enNo.test(cleanHeader)) {
      role = 'enNo';
      label = rawHeader || 'EnNo (PIN / ID Absensi)';
      if (!foundEnNoId) foundEnNoId = `col_${i}_enNo`;
    } else if (HEADER_PATTERNS.dateTime.test(cleanHeader)) {
      role = 'dateTime';
      label = rawHeader || 'DateTime (Waktu Absensi)';
      if (!foundDateTimeId) foundDateTimeId = `col_${i}_dateTime`;
    } else if (HEADER_PATTERNS.name.test(cleanHeader)) {
      role = 'name';
      label = rawHeader || 'Name (Nama)';
    } else if (HEADER_PATTERNS.no.test(cleanHeader)) {
      role = 'no';
      label = rawHeader || 'No (Urutan)';
    } else if (HEADER_PATTERNS.mchn.test(cleanHeader)) {
      role = 'mchn';
      label = rawHeader || 'Mchn (Mesin)';
    } else if (HEADER_PATTERNS.mode.test(cleanHeader)) {
      role = 'mode';
      label = rawHeader || 'Mode';
    } else if (HEADER_PATTERNS.ioMd.test(cleanHeader)) {
      role = 'ioMd';
      label = rawHeader || 'IOMd (Status)';
    } else {
      // Heuristic based on sample value content if header didn't match
      if (dateTimeRegex.test(sampleVal)) {
        role = 'dateTime';
        label = rawHeader ? `${rawHeader} (DateTime)` : 'DateTime (Waktu Absensi)';
        if (!foundDateTimeId) foundDateTimeId = `col_${i}_dateTime`;
      } else if (/^\d{1,12}$/.test(sampleVal) && !foundEnNoId) {
        role = 'enNo';
        label = rawHeader ? `${rawHeader} (EnNo)` : 'EnNo (PIN / No. Absen)';
        foundEnNoId = `col_${i}_enNo`;
      } else if (/[a-zA-Z]{3,}/.test(sampleVal) && !sampleVal.includes('/') && !sampleVal.includes('-')) {
        role = 'name';
        label = rawHeader ? `${rawHeader} (Nama)` : `Nama / Teks (Kolom ${i + 1})`;
      }
    }

    const colId = `col_${i}_${role !== 'other' ? role : i}`;

    detectedColumns.push({
      id: colId,
      index: i,
      label,
      originalHeader: rawHeader || `Kolom ${i + 1}`,
      sampleValue: sampleVal || '-',
      role,
      selected: role === 'enNo' || role === 'dateTime',
    });
  }

  // Ensure defaultEnNoId and defaultDateTimeId are assigned
  if (!foundEnNoId) {
    const enNoCol = detectedColumns.find(c => c.role === 'enNo') || detectedColumns.find(c => /^\d+$/.test(c.sampleValue)) || detectedColumns[0];
    if (enNoCol) foundEnNoId = enNoCol.id;
  }

  if (!foundDateTimeId) {
    const dtCol = detectedColumns.find(c => c.role === 'dateTime') || detectedColumns.find(c => dateTimeRegex.test(c.sampleValue)) || detectedColumns[detectedColumns.length - 1];
    if (dtCol) foundDateTimeId = dtCol.id;
  }

  // Default selected column IDs are [enNo, dateTime] in order (Rule 1 & Rule 4)
  const defaultSelectedIds: string[] = [];
  if (foundEnNoId) defaultSelectedIds.push(foundEnNoId);
  if (foundDateTimeId && foundDateTimeId !== foundEnNoId) defaultSelectedIds.push(foundDateTimeId);

  // If none detected, select first 2 columns
  if (defaultSelectedIds.length === 0) {
    detectedColumns.slice(0, 2).forEach(c => defaultSelectedIds.push(c.id));
  }

  return {
    detectedColumns,
    hasHeader: isHeader,
    defaultEnNoId: foundEnNoId || detectedColumns[0]?.id || 'col_0_enNo',
    defaultDateTimeId: foundDateTimeId || detectedColumns[1]?.id || 'col_1_dateTime',
    defaultSelectedIds,
  };
}

/**
 * Parses attendance raw text and outputs structured rows and CSV formatted string
 * Supports:
 * - Dynamic Column Filter & Reordering
 * - Excel-style DateTime filtering by year, month, or specific date
 * - First-digit replacement of EnNo with selected prefix code
 * - Flexible Delimiter formatting with trailing delimiter on every row (Rule 3 & 4)
 */
export function parseAttendanceText(
  rawText: string,
  options: ParseOptions
): ConversionResult {
  const delimiter = options.delimiter || ',';
  const dateSeparator: '-' | '/' = options.dateSeparator || '/';
  const lineEnding: '\r\n' | '\n' = options.lineEnding || '\r\n';
  const prefixCode = options.prefixCode !== undefined ? options.prefixCode : '2';
  const dateFilter = options.dateFilter;
  const enNoFilter = options.enNoFilter;
  const colFilter = options.columnFilter;

  const lines = rawText.split(/\r?\n/);
  const parsedRows: RawAttendanceRow[] = [];

  // Date & EnNo frequency trackers (collected from all valid rows before filtering)
  const dateFrequencyMap = new Map<string, { dateKey: string; displayDate: string; year: string; month: string; day: string; count: number }>();
  const enNoFrequencyMap = new Map<string, { enNo: string; convertedEnNo: string; name?: string; count: number }>();

  // Regex patterns for fallback line detection
  const dateTimeRegex = /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})\s+(\d{1,2}:\d{2}(?::\d{2})?)/;
  const enNoRegex = /\b\d{1,15}\b/;

  // First pass: Detect columns structure
  const structure = detectFileStructure(rawText, colFilter?.inputDelimiter || 'auto');
  const detectedColumns = structure.detectedColumns;

  const hasHeaderRow = colFilter !== undefined ? colFilter.hasHeaderRow : structure.hasHeader;
  const enNoColId = colFilter?.enNoColumnId || structure.defaultEnNoId;
  const dateTimeColId = colFilter?.dateTimeColumnId || structure.defaultDateTimeId;
  const selectedColIds = (colFilter?.selectedColumnIds && colFilter.selectedColumnIds.length > 0)
    ? colFilter.selectedColumnIds
    : structure.defaultSelectedIds;

  // Resolve mapped column indexes
  const enNoColObj = detectedColumns.find(c => c.id === enNoColId);
  const dateTimeColObj = detectedColumns.find(c => c.id === dateTimeColId);
  const enNoIndex = enNoColObj ? enNoColObj.index : -1;
  const dateTimeIndex = dateTimeColObj ? dateTimeColObj.index : -1;

  let hasFoundHeader = false;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const trimmed = rawLine.trim();

    // Skip empty lines
    if (!trimmed) {
      return;
    }

    const tokens = splitLineTokens(trimmed, colFilter?.inputDelimiter || 'auto');

    // Check if this is the header line
    if (!hasFoundHeader && hasHeaderRow) {
      const isHeader = checkIsHeaderRow(tokens);
      if (isHeader || idx === 0) {
        hasFoundHeader = true;
        return; // Skip header line from data processing
      }
    }

    let enNo = '';
    let dateTime = '';
    let name = '';
    let no = '';
    let mchn = '';
    let mode = '';
    let ioMd = '';

    const extractedMap: Record<string, string> = {};

    // 1. Extract values from mapped columns
    if (enNoIndex >= 0 && tokens[enNoIndex] !== undefined) {
      enNo = tokens[enNoIndex].trim();
    }
    if (dateTimeIndex >= 0 && tokens[dateTimeIndex] !== undefined) {
      dateTime = tokens[dateTimeIndex].trim();
    }

    // 2. Fallbacks if mapped columns are empty or not found
    if (!enNo) {
      const foundEnNo = tokens.find(t => /^\d{1,15}$/.test(t)) || trimmed.match(enNoRegex)?.[0];
      if (foundEnNo) enNo = foundEnNo;
    }

    if (!dateTime || !dateTimeRegex.test(dateTime)) {
      const dtMatch = trimmed.match(dateTimeRegex);
      if (dtMatch) {
        dateTime = dtMatch[0];
      }
    }

    // Extract other standard fields for display if available
    tokens.forEach((val, colIdx) => {
      const colObj = detectedColumns.find(c => c.index === colIdx);
      if (colObj) {
        extractedMap[colObj.id] = val.trim();
        if (colObj.role === 'name') name = val.trim();
        if (colObj.role === 'no') no = val.trim();
        if (colObj.role === 'mchn') mchn = val.trim();
        if (colObj.role === 'mode') mode = val.trim();
        if (colObj.role === 'ioMd') ioMd = val.trim();
      }
    });

    if (enNo && dateTime) {
      const normalizedDt = normalizeDateTime(dateTime, dateSeparator);
      const convertedEnNo = convertEnNo(enNo, prefixCode);
      const dateInfo = extractDateInfo(normalizedDt, dateSeparator);

      if (dateInfo) {
        const currentCount = dateFrequencyMap.get(dateInfo.dateKey)?.count || 0;
        dateFrequencyMap.set(dateInfo.dateKey, {
          dateKey: dateInfo.dateKey,
          displayDate: dateInfo.displayDate,
          year: dateInfo.year,
          month: dateInfo.month,
          day: dateInfo.day,
          count: currentCount + 1,
        });
      }

      const existingEnNo = enNoFrequencyMap.get(enNo);
      enNoFrequencyMap.set(enNo, {
        enNo,
        convertedEnNo,
        name: existingEnNo?.name || name || undefined,
        count: (existingEnNo?.count || 0) + 1,
      });

      // 3. Assemble CSV Line based on user's selected column order (Rule 3 & 4)
      const lineComponents: string[] = [];

      selectedColIds.forEach((cId) => {
        const colDef = detectedColumns.find(c => c.id === cId);
        if (!colDef) return;

        if (cId === enNoColId || colDef.role === 'enNo') {
          // Output converted EnNo with 1st digit replaced by prefix
          lineComponents.push(convertedEnNo);
        } else if (cId === dateTimeColId || colDef.role === 'dateTime') {
          // Output normalized DateTime
          lineComponents.push(normalizedDt);
        } else {
          // Output other column value
          const rawVal = extractedMap[cId] !== undefined
            ? extractedMap[cId]
            : (tokens[colDef.index] || '');
          lineComponents.push(rawVal);
        }
      });

      // If user selected 0 columns, fallback to standard [EnNo, DateTime]
      if (lineComponents.length === 0) {
        lineComponents.push(convertedEnNo, normalizedDt);
      }

      // Rule 4: Data kolom dipisahkan oleh koma/titik koma, dan diakhiri oleh koma/titik koma pada setiap barisnya
      const csvLine = lineComponents.join(delimiter) + delimiter;

      parsedRows.push({
        lineNumber: lineNum,
        no,
        mchn,
        enNo,
        name,
        mode,
        ioMd,
        dateTime,
        convertedEnNo,
        normalizedDateTime: normalizedDt,
        csvLine,
        isValid: true,
        dateKey: dateInfo?.dateKey,
        year: dateInfo?.year,
        month: dateInfo?.month,
        day: dateInfo?.day,
        rawColumns: tokens,
        extractedValues: extractedMap,
      });
    } else {
      parsedRows.push({
        lineNumber: lineNum,
        enNo: enNo || '-',
        dateTime: dateTime || '-',
        convertedEnNo: '-',
        normalizedDateTime: '-',
        csvLine: `[Gagal diproses baris ${lineNum}]: ${trimmed}`,
        isValid: false,
        errorMessage: 'Format EnNo atau DateTime tidak terdeteksi pada baris ini',
        rawColumns: tokens,
      });
    }
  });

  // Collect available dates array sorted ascending
  const availableDates = Array.from(dateFrequencyMap.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  // Collect available EnNos array sorted naturally (numeric-aware)
  const availableEnNos = Array.from(enNoFrequencyMap.values()).sort((a, b) =>
    a.enNo.localeCompare(b.enNo, 'id', { numeric: true })
  );
  const totalUnfilteredValidCount = parsedRows.filter(r => r.isValid).length;

  // Apply DateTime and EnNo filters strictly if enabled
  let filteredRows: RawAttendanceRow[] = parsedRows.filter(r => r.isValid);
  let isFilteredByDate = false;
  let isFilteredByEnNo = false;

  if (dateFilter && dateFilter.enabled) {
    isFilteredByDate = true;
    const selectedKeysSet = new Set(dateFilter.selectedDateKeys || []);

    filteredRows = filteredRows.filter((r) => {
      if (!r.dateKey) return false;
      return selectedKeysSet.has(r.dateKey);
    });
  }

  if (enNoFilter && enNoFilter.enabled) {
    isFilteredByEnNo = true;
    const selectedEnNosSet = new Set((enNoFilter.selectedEnNos || []).map(v => v.trim()));

    filteredRows = filteredRows.filter((r) => selectedEnNosSet.has(r.enNo.trim()));
  }

  const validCount = filteredRows.length;
  const errorCount = parsedRows.filter(r => !r.isValid).length;

  // Assemble Header Line
  // e.g. ",,x" or ";;x" or matching header configuration
  const headerLine = options.customHeaderFull || `${delimiter}${delimiter}${options.headerTag || 'x'}`;

  // Assemble full CSV content strictly matching filteredRows
  // Tanda enter / line break disetiap akhir baris data, agar hasil .csv dianggap baris perbaris
  const validCsvLines = filteredRows.map(r => r.csvLine);
  const allLines = [headerLine, ...validCsvLines];
  const csvContent = allLines.join(lineEnding) + lineEnding;

  return {
    headerLine,
    totalLines: parsedRows.length,
    validCount,
    errorCount,
    totalUnfilteredValidCount,
    isFilteredByDate,
    isFilteredByEnNo,
    rows: filteredRows,
    csvContent,
    convertedAt: new Date().toISOString(),
    originalFileName: options.originalFileName || 'input.txt',
    outputFileName: options.outputFileName || `absensi_${isNoPrefix(prefixCode) ? 'asli' : (prefixCode || '2')}_${new Date().toISOString().slice(0, 10)}.csv`,
    delimiter,
    dateSeparator,
    lineEnding,
    prefixUsed: prefixCode,
    detectedColumns,
    selectedColumnIds: selectedColIds,
    availableDates,
    availableEnNos,
  };
}

/**
 * Realistic multi-date sample test data spanning May 12, May 13, May 14, and June 01 2025
 */
export const SAMPLE_TXT_DATA = `No\tMchn\tEnNo\t\tName\t\tMode\tIOMd\tDateTime\t
000001\t1\t000000045\tai cumyati    \t1\t0\t2025/05/12  15:47:14
000002\t1\t43\tai rohaeti    \t1\t0\t2025/05/12  15:47:22
000003\t1\t000000218\tPipih S       \t1\t0\t2025/05/12  15:47:27
000004\t1\t74\tsri rahayu    \t1\t0\t2025/05/12  15:47:33
000005\t1\t000000029\tsri endah     \t1\t0\t2025/05/12  15:47:38
000006\t1\t38\tcahyati g1    \t1\t0\t2025/05/13  07:15:10
000007\t1\t000000193\teti Rohaeti   \t1\t0\t2025/05/13  07:18:48
000008\t1\t000000171\tRian kusuma   \t1\t0\t2025/05/13  07:22:54
000009\t1\t114\tyani s g1     \t1\t0\t2025/05/13  16:01:20
000010\t1\t000000055\tahmad a       \t1\t0\t2025/05/13  16:05:44
000011\t1\t000000052\ttina r        \t1\t0\t2025/05/14  08:00:15
000012\t1\t11\tai ratna      \t1\t0\t2025/05/14  08:02:14
000013\t1\t000000044\tisum sumarni  \t1\t0\t2025/05/14  17:30:19
000014\t1\t3\tsanti a       \t1\t0\t2025/05/14  17:35:25
000015\t1\t000000197\tAi Hayat      \t1\t0\t2025/06/01  07:45:30
000016\t1\t59\tepul s        \t1\t0\t2025/06/01  07:48:36
000017\t1\t000000124\tiis karmilah  \t1\t0\t2025/06/01  17:00:41
000018\t1\t000000115\tbudi satria   \t1\t0\t2025/06/01  17:05:46
000019\t1\t000000164\tMarlina       \t1\t0\t2025/06/02  08:10:52
000020\t1\t118\tadi irawan    \t1\t0\t2025/06/02  08:15:59`;

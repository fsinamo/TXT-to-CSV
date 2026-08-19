import { ConversionResult, RawAttendanceRow, DateFilterSelection } from '../types';

export interface ParseOptions {
  prefixCode: string;
  delimiter: ',' | ';';
  headerTag?: string; // e.g. "x" to produce ",,x" or custom header
  customHeaderFull?: string;
  originalFileName?: string;
  outputFileName?: string;
  dateFilter?: DateFilterSelection;
}

export interface ParsedDateInfo {
  raw: string;
  dateKey: string; // "YYYY-MM-DD"
  year: string;    // "2025"
  month: string;   // "05"
  day: string;     // "12"
  displayDate: string; // "12/05/2025"
}

export const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

/**
 * Extracts normalized YYYY-MM-DD components from varied date strings
 * (e.g. "2025/05/12 15:47:14", "2025-5-12", "12/05/2025")
 */
export function extractDateInfo(dtStr: string): ParsedDateInfo | null {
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
      displayDate: `${day}/${month}/${year}`,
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
      displayDate: `${day}/${month}/${year}`,
    };
  }

  return null;
}

/**
 * Normalizes extra whitespace while preserving date-time structure
 * e.g. "2025/05/12   15:47:14" -> "2025/05/12 15:47:14"
 */
export function normalizeDateTime(dtStr: string): string {
  if (!dtStr) return '';
  return dtStr.trim().replace(/\s+/g, ' ');
}

/**
 * Replaces the first character of EnNo with the chosen prefix code
 * e.g. EnNo "000000045" with prefix "2" -> "200000045"
 */
export function convertEnNo(enNo: string, prefixCode: string): string {
  const cleanEnNo = enNo.trim();
  if (!cleanEnNo) return prefixCode;
  if (!prefixCode) return cleanEnNo;
  
  // Replace the first character with prefixCode
  return prefixCode + cleanEnNo.substring(1);
}

/**
 * Identifies column positions from the header row if present
 */
function analyzeHeader(line: string): { enNoIndex: number; dateTimeIndex: number; nameIndex: number; isHeader: boolean } {
  const lower = line.toLowerCase();
  const isHeader = lower.includes('enno') || lower.includes('date') || lower.includes('mchn') || lower.includes('iomd') || lower.includes('pin');
  
  if (!isHeader) {
    return { enNoIndex: -1, dateTimeIndex: -1, nameIndex: -1, isHeader: false };
  }

  // Split by tabs or 2+ spaces
  const parts = line.split(/\t+|\s{2,}/).map(p => p.trim()).filter(Boolean);
  
  const enNoIndex = parts.findIndex(p => p.toLowerCase().includes('enno') || p.toLowerCase() === 'pin' || p.toLowerCase().includes('id'));
  const dateTimeIndex = parts.findIndex(p => p.toLowerCase().includes('datetime') || p.toLowerCase().includes('date') || p.toLowerCase().includes('waktu'));
  const nameIndex = parts.findIndex(p => p.toLowerCase().includes('name') || p.toLowerCase().includes('nama'));

  return { enNoIndex, dateTimeIndex, nameIndex, isHeader: true };
}

/**
 * Parses attendance raw text and outputs structured rows and CSV formatted string
 * Supports Excel-style DateTime filtering by year, month, or specific date
 */
export function parseAttendanceText(
  rawText: string,
  options: ParseOptions
): ConversionResult {
  const delimiter = options.delimiter || ',';
  const prefixCode = options.prefixCode !== undefined ? options.prefixCode : '2';
  const headerLine = options.customHeaderFull || `${delimiter}${delimiter}${options.headerTag || 'x'}`;
  const dateFilter = options.dateFilter;
  
  const lines = rawText.split(/\r?\n/);
  const parsedRows: RawAttendanceRow[] = [];
  
  // Date frequency tracker
  const dateFrequencyMap = new Map<string, { dateKey: string; displayDate: string; year: string; month: string; day: string; count: number }>();

  // Regex patterns for fallback line detection:
  const dateTimeRegex = /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})\s+(\d{1,2}:\d{2}(?::\d{2})?)/;
  const enNoRegex = /\b\d{4,15}\b/;

  let hasFoundHeader = false;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const trimmed = rawLine.trim();

    // Skip empty lines
    if (!trimmed) {
      return;
    }

    // Check if this is the header line
    if (!hasFoundHeader) {
      const headerCheck = analyzeHeader(trimmed);
      if (headerCheck.isHeader) {
        hasFoundHeader = true;
        return; // Skip header line from conversion data
      }
    }

    let enNo = '';
    let dateTime = '';
    let name = '';
    let no = '';
    let mchn = '';
    let mode = '';
    let ioMd = '';

    // Strategy 1: Tab-delimited parsing
    if (trimmed.includes('\t')) {
      const parts = trimmed.split('\t').map(p => p.trim());
      if (parts.length >= 4) {
        no = parts[0] || '';
        mchn = parts[1] || '';
        enNo = parts[2] || '';
        name = parts[3] || '';
        mode = parts[4] || '';
        ioMd = parts[5] || '';
        dateTime = parts[parts.length - 1] || '';
        
        if (!/^\d+$/.test(enNo)) {
          const foundEnNo = parts.find(p => /^\d{4,}$/.test(p));
          if (foundEnNo) enNo = foundEnNo;
        }
        if (!dateTimeRegex.test(dateTime)) {
          const foundDt = parts.find(p => dateTimeRegex.test(p));
          if (foundDt) dateTime = foundDt;
        }
      }
    }

    // Strategy 2: If Tab parsing failed, try Regex extraction
    if (!enNo || !dateTime) {
      const dtMatch = trimmed.match(dateTimeRegex);
      if (dtMatch) {
        dateTime = dtMatch[0];
        
        const withoutDt = trimmed.replace(dtMatch[0], ' ');
        const tokens = withoutDt.split(/\s+/).filter(Boolean);
        
        if (tokens.length >= 1) {
          if (tokens.length >= 3 && /^\d+$/.test(tokens[0]) && /^\d+$/.test(tokens[1]) && /^\d{3,}$/.test(tokens[2])) {
            no = tokens[0];
            mchn = tokens[1];
            enNo = tokens[2];
            name = tokens.slice(3, tokens.length - 2).join(' ');
          } else {
            const foundDigit = tokens.find(t => /^\d{4,}$/.test(t)) || tokens.find(t => /^\d+$/.test(t));
            if (foundDigit) enNo = foundDigit;
          }
        }
      }
    }

    // Strategy 3: Multi-space column splitting
    if (!enNo || !dateTime) {
      const parts = trimmed.split(/\s{2,}/).map(p => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const foundDt = parts.find(p => dateTimeRegex.test(p));
        const foundEnNo = parts.find(p => enNoRegex.test(p));
        if (foundDt) dateTime = foundDt;
        if (foundEnNo) enNo = foundEnNo;
      }
    }

    if (enNo && dateTime) {
      const normalizedDt = normalizeDateTime(dateTime);
      const convertedEnNo = convertEnNo(enNo, prefixCode);
      const csvLine = `${convertedEnNo}${delimiter}${normalizedDt}${delimiter}`;
      const dateInfo = extractDateInfo(normalizedDt);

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
        errorMessage: 'Format EnNo atau DateTime tidak terdeteksi',
      });
    }
  });

  // Collect available dates array sorted ascending
  const availableDates = Array.from(dateFrequencyMap.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const totalUnfilteredValidCount = parsedRows.filter(r => r.isValid).length;

  // Apply DateTime filter strictly if enabled
  let filteredRows: RawAttendanceRow[] = [];
  let isFilteredByDate = false;

  if (dateFilter && dateFilter.enabled) {
    isFilteredByDate = true;
    const selectedKeysSet = new Set(dateFilter.selectedDateKeys || []);

    filteredRows = parsedRows.filter((r) => {
      if (!r.isValid) return false;
      if (!r.dateKey) return false; // Exclude if dateKey is missing when filter is active
      return selectedKeysSet.has(r.dateKey);
    });
  } else {
    filteredRows = parsedRows.filter(r => r.isValid);
  }

  const validCount = filteredRows.length;
  const errorCount = parsedRows.filter(r => !r.isValid).length;

  // Assemble full CSV content strictly matching filteredRows
  const validCsvLines = filteredRows.map(r => r.csvLine);
  const csvContent = [headerLine, ...validCsvLines].join('\n');

  return {
    headerLine,
    totalLines: parsedRows.length,
    validCount,
    errorCount,
    totalUnfilteredValidCount,
    isFilteredByDate,
    rows: filteredRows,
    csvContent,
    convertedAt: new Date().toISOString(),
    originalFileName: options.originalFileName || 'input.txt',
    outputFileName: options.outputFileName || `absensi_${options.prefixCode || '2'}_${new Date().toISOString().slice(0, 10)}.csv`,
    delimiter,
    prefixUsed: prefixCode,
    availableDates,
  };
}

/**
 * Realistic multi-date sample test data spanning May 12, May 13, May 14, and June 01 2025
 */
export const SAMPLE_TXT_DATA = `No\tMchn\tEnNo\t\tName\t\tMode\tIOMd\tDateTime\t
000001\t1\t000000045\tai cumyati    \t1\t0\t2025/05/12  15:47:14
000002\t1\t000000043\tai rohaeti    \t1\t0\t2025/05/12  15:47:22
000003\t1\t000000218\tPipih S       \t1\t0\t2025/05/12  15:47:27
000004\t1\t000000074\tsri rahayu    \t1\t0\t2025/05/12  15:47:33
000005\t1\t000000029\tsri endah     \t1\t0\t2025/05/12  15:47:38
000006\t1\t000000038\tcahyati g1    \t1\t0\t2025/05/13  07:15:10
000007\t1\t000000193\teti Rohaeti   \t1\t0\t2025/05/13  07:18:48
000008\t1\t000000171\tRian kusuma   \t1\t0\t2025/05/13  07:22:54
000009\t1\t000000114\tyani s g1     \t1\t0\t2025/05/13  16:01:20
000010\t1\t000000055\tahmad a       \t1\t0\t2025/05/13  16:05:44
000011\t1\t000000052\ttina r        \t1\t0\t2025/05/14  08:00:15
000012\t1\t000000011\tai ratna      \t1\t0\t2025/05/14  08:02:14
000013\t1\t000000044\tisum sumarni  \t1\t0\t2025/05/14  17:30:19
000014\t1\t000000003\tsanti a       \t1\t0\t2025/05/14  17:35:25
000015\t1\t000000197\tAi Hayat      \t1\t0\t2025/06/01  07:45:30
000016\t1\t000000059\tepul s        \t1\t0\t2025/06/01  07:48:36
000017\t1\t000000124\tiis karmilah  \t1\t0\t2025/06/01  17:00:41
000018\t1\t000000115\tbudi satria   \t1\t0\t2025/06/01  17:05:46
000019\t1\t000000164\tMarlina       \t1\t0\t2025/06/02  08:10:52
000020\t1\t000000118\tadi irawan    \t1\t0\t2025/06/02  08:15:59`;

import { ConversionResult, RawAttendanceRow } from '../types';

export interface ParseOptions {
  prefixCode: string;
  delimiter: ',' | ';';
  headerTag?: string; // e.g. "x" to produce ",,x" or custom header
  customHeaderFull?: string;
  originalFileName?: string;
  outputFileName?: string;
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
  
  let enNoIndex = parts.findIndex(p => p.toLowerCase().includes('enno') || p.toLowerCase() === 'pin' || p.toLowerCase().includes('id'));
  let dateTimeIndex = parts.findIndex(p => p.toLowerCase().includes('datetime') || p.toLowerCase().includes('date') || p.toLowerCase().includes('waktu'));
  let nameIndex = parts.findIndex(p => p.toLowerCase().includes('name') || p.toLowerCase().includes('nama'));

  return { enNoIndex, dateTimeIndex, nameIndex, isHeader: true };
}

/**
 * Parses attendance raw text and outputs structured rows and CSV formatted string
 */
export function parseAttendanceText(
  rawText: string,
  options: ParseOptions
): ConversionResult {
  const delimiter = options.delimiter || ',';
  const prefixCode = options.prefixCode !== undefined ? options.prefixCode : '2';
  const headerLine = options.customHeaderFull || `${delimiter}${delimiter}${options.headerTag || 'x'}`;
  
  const lines = rawText.split(/\r?\n/);
  const rows: RawAttendanceRow[] = [];
  let validCount = 0;
  let errorCount = 0;

  // Regex patterns for fallback line detection:
  // Date time pattern: YYYY/MM/DD or YYYY-MM-DD or DD/MM/YYYY followed by HH:mm:ss
  const dateTimeRegex = /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})\s+(\d{1,2}:\d{2}(?::\d{2})?)/;
  // EnNo pattern: sequence of 3 to 15 digits
  const enNoRegex = /\b\d{4,15}\b/;

  let hasFoundHeader = false;
  let headerIndexes = { enNoIndex: -1, dateTimeIndex: -1, nameIndex: -1, isHeader: false };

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
        headerIndexes = headerCheck;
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
      // Typical columns: No(0), Mchn(1), EnNo(2), Name(3), Mode(4), IOMd(5), DateTime(6)
      if (parts.length >= 4) {
        no = parts[0] || '';
        mchn = parts[1] || '';
        enNo = parts[2] || '';
        name = parts[3] || '';
        mode = parts[4] || '';
        ioMd = parts[5] || '';
        dateTime = parts[parts.length - 1] || '';
        
        // If enNo is not numbers, find the numeric one
        if (!/^\d+$/.test(enNo)) {
          const foundEnNo = parts.find(p => /^\d{4,}$/.test(p));
          if (foundEnNo) enNo = foundEnNo;
        }
        // Verify dateTime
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
        
        // Remove datetime from string to find other tokens
        const withoutDt = trimmed.replace(dtMatch[0], ' ');
        const tokens = withoutDt.split(/\s+/).filter(Boolean);
        
        // Look for tokens
        if (tokens.length >= 1) {
          // Typically No is tokens[0], Mchn is tokens[1], EnNo is tokens[2]
          if (tokens.length >= 3 && /^\d+$/.test(tokens[0]) && /^\d+$/.test(tokens[1]) && /^\d{3,}$/.test(tokens[2])) {
            no = tokens[0];
            mchn = tokens[1];
            enNo = tokens[2];
            name = tokens.slice(3, tokens.length - 2).join(' ');
          } else {
            // Find first long digit sequence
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
      // Rule 4: Data EnNo and DateTime dipisahkan oleh delimiter dan diakhiri oleh delimiter pada setiap baris
      const csvLine = `${convertedEnNo}${delimiter}${normalizedDt}${delimiter}`;

      rows.push({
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
      });
      validCount++;
    } else {
      // Row could not be parsed properly
      rows.push({
        lineNumber: lineNum,
        enNo: enNo || '-',
        dateTime: dateTime || '-',
        convertedEnNo: '-',
        normalizedDateTime: '-',
        csvLine: `[Gagal diproses baris ${lineNum}]: ${trimmed}`,
        isValid: false,
        errorMessage: 'Format EnNo atau DateTime tidak terdeteksi',
      });
      errorCount++;
    }
  });

  // Assemble full CSV content
  // Rule 5: baris pertama sebelum hasil konversi diisi dengan ,,x (atau ;;x)
  const validCsvLines = rows.filter(r => r.isValid).map(r => r.csvLine);
  const csvContent = [headerLine, ...validCsvLines].join('\n');

  return {
    headerLine,
    totalLines: rows.length,
    validCount,
    errorCount,
    rows,
    csvContent,
    convertedAt: new Date().toISOString(),
    originalFileName: options.originalFileName || 'input.txt',
    outputFileName: options.outputFileName || `absensi_${options.prefixCode || '2'}_${new Date().toISOString().slice(0, 10)}.csv`,
    delimiter,
    prefixUsed: prefixCode,
  };
}

/**
 * Sample test data for attendance machines
 */
export const SAMPLE_TXT_DATA = `No\tMchn\tEnNo\t\tName\t\tMode\tIOMd\tDateTime\t
000001\t1\t000000045\tai cumyati    \t1\t0\t2025/05/12  15:47:14
000002\t1\t000000043\tai rohaeti    \t1\t0\t2025/05/12  15:47:22
000003\t1\t000000218\tPipih S       \t1\t0\t2025/05/12  15:47:27
000004\t1\t000000074\tsri rahayu    \t1\t0\t2025/05/12  15:47:33
000005\t1\t000000029\tsri endah     \t1\t0\t2025/05/12  15:47:38
000006\t1\t000000038\tcahyati g1    \t1\t0\t2025/05/12  15:47:43
000007\t1\t000000193\teti Rohaeti   \t1\t0\t2025/05/12  15:47:48
000008\t1\t000000171\tRian kusuma   \t1\t0\t2025/05/12  15:47:54
000009\t1\t000000114\tyani s g1     \t1\t0\t2025/05/12  15:47:58
000010\t1\t000000055\tahmad a       \t1\t0\t2025/05/12  15:48:04
000011\t1\t000000052\ttina r        \t1\t0\t2025/05/12  15:48:09
000012\t1\t000000011\tai ratna      \t1\t0\t2025/05/12  15:48:14
000013\t1\t000000044\tisum sumarni  \t1\t0\t2025/05/12  15:48:19
000014\t1\t000000003\tsanti a       \t1\t0\t2025/05/12  15:48:25
000015\t1\t000000197\tAi Hayat      \t1\t0\t2025/05/12  15:48:30
000016\t1\t000000059\tepul s        \t1\t0\t2025/05/12  15:48:36
000017\t1\t000000124\tiis karmilah  \t1\t0\t2025/05/12  15:48:41
000018\t1\t000000115\tbudi satria   \t1\t0\t2025/05/12  15:48:46
000019\t1\t000000164\tMarlina       \t1\t0\t2025/05/12  15:48:52
000020\t1\t000000118\tadi irawan    \t1\t0\t2025/05/12  15:48:59`;

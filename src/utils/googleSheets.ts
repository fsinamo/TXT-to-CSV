import { RawAttendanceRow } from '../types';

export interface SyncToSheetsPayload {
  action: 'insert_attendance' | 'test_connection';
  sheetName?: string;
  prefixUsed?: string;
  originalFileName?: string;
  timestamp?: string;
  totalRecords?: number;
  data: Array<{
    enNoOriginal: string;
    enNoConverted: string;
    dateTime: string;
    name?: string;
    rawLine?: string;
  }>;
}

export interface SyncResult {
  success: boolean;
  message: string;
  rowsInserted?: number;
  details?: unknown;
}

/**
 * Sends converted attendance data to Google Apps Script Web App URL
 */
export async function syncToGoogleAppsScript(
  appsScriptUrl: string,
  rows: RawAttendanceRow[],
  metadata: {
    sheetName?: string;
    prefixUsed?: string;
    originalFileName?: string;
  }
): Promise<SyncResult> {
  const cleanUrl = appsScriptUrl?.trim();
  if (!cleanUrl) {
    return {
      success: false,
      message: 'URL Google Apps Script belum diisi di menu Pengaturan.',
    };
  }

  if (!cleanUrl.startsWith('https://script.google.com/')) {
    return {
      success: false,
      message: 'Format URL Google Apps Script tidak valid. URL harus dimulai dengan https://script.google.com/',
    };
  }

  const validRows = rows.filter(r => r.isValid);
  if (validRows.length === 0) {
    return {
      success: false,
      message: 'Tidak ada baris data valid untuk dikirim ke Google Sheets.',
    };
  }

  const payload: SyncToSheetsPayload = {
    action: 'insert_attendance',
    sheetName: metadata.sheetName || 'DataAbsensi',
    prefixUsed: metadata.prefixUsed || '',
    originalFileName: metadata.originalFileName || 'data.txt',
    timestamp: new Date().toISOString(),
    totalRecords: validRows.length,
    data: validRows.map(r => ({
      enNoOriginal: r.enNo,
      enNoConverted: r.convertedEnNo,
      dateTime: r.normalizedDateTime,
      name: r.name || '',
      rawLine: r.csvLine,
    })),
  };

  try {
    // Google Apps Script Web Apps require POST with JSON string
    const response = await fetch(cleanUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8', // Uses text/plain to avoid CORS preflight issues with GAS
      },
      body: JSON.stringify(payload),
    });

    const textResponse = await response.text();
    let jsonResponse;
    try {
      jsonResponse = JSON.parse(textResponse);
    } catch {
      // Sometimes GAS returns HTML redirect or plain text
      jsonResponse = { status: response.ok ? 'success' : 'error', message: textResponse };
    }

    if (response.ok && (jsonResponse.status === 'success' || jsonResponse.result === 'success' || !jsonResponse.status)) {
      return {
        success: true,
        message: jsonResponse.message || `Berhasil mengirim ${validRows.length} data absensi ke Google Sheets.`,
        rowsInserted: validRows.length,
        details: jsonResponse,
      };
    } else {
      return {
        success: false,
        message: jsonResponse.message || 'Google Apps Script merespons dengan kesalahan.',
        details: jsonResponse,
      };
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      message: `Gagal menghubungi Google Apps Script: ${errorMsg}. Pastikan Web App di-deploy dengan akses "Anyone" (Siapa Saja).`,
    };
  }
}

/**
 * Tests connection to Google Apps Script Web App
 */
export async function testAppsScriptConnection(appsScriptUrl: string, sheetName: string): Promise<SyncResult> {
  const cleanUrl = appsScriptUrl?.trim();
  if (!cleanUrl) {
    return {
      success: false,
      message: 'Masukkan URL Google Apps Script terlebih dahulu.',
    };
  }

  const payload: SyncToSheetsPayload = {
    action: 'test_connection',
    sheetName: sheetName || 'DataAbsensi',
    timestamp: new Date().toISOString(),
    totalRecords: 0,
    data: [],
  };

  try {
    const response = await fetch(cleanUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = { status: 'ok', message: text };
    }

    return {
      success: response.ok,
      message: json.message || 'Koneksi ke Google Apps Script berhasil terhubung!',
      details: json,
    };
  } catch (err: unknown) {
    return {
      success: false,
      message: `Koneksi gagal: ${err instanceof Error ? err.message : String(err)}. Pastikan opsi Deploy Web App diset ke "Execute as: Me" dan "Who has access: Anyone".`,
    };
  }
}

/**
 * Standard Apps Script template for user's Google Sheet
 */
export const APPS_SCRIPT_TEMPLATE = `/**
 * Google Apps Script untuk TXT to CSV Attendance Converter
 * Petunjuk Pemasangan:
 * 1. Buka Google Sheets baru di https://sheets.new
 * 2. Klik menu 'Extensions' (Ekstensi) > 'Apps Script'
 * 3. Hapus kode bawaan dan tempel (Paste) seluruh kode di bawah ini.
 * 4. Klik tombol 'Deploy' (Terapkan) > 'New deployment' (Penerapan baru)
 * 5. Pilih icon Gear > 'Web app' (Aplikasi web)
 * 6. Set Description: "Attendance Sync"
 * 7. Set 'Execute as': "Me (email Anda)"
 * 8. Set 'Who has access': "Anyone" (Siapa saja - PENTING agar dapat diakses dari browser)
 * 9. Klik 'Deploy' dan salin URL Web App ke Pengaturan aplikasi TXT to CSV Converter.
 */

function doPost(e) {
  try {
    var rawData = e.postData.contents;
    var payload = JSON.parse(rawData);
    var action = payload.action || 'insert_attendance';
    var sheetName = payload.sheetName || 'DataAbsensi';

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);

    // Buat sheet baru jika belum ada
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      // Buat Header kolom
      sheet.appendRow([
        'Timestamp Sync',
        'EnNo Baru (Hasil)',
        'DateTime Absensi',
        'EnNo Asli',
        'Nama Karyawan',
        'File Sumber',
        'Format Baris CSV'
      ]);
      // Format Header
      var headerRange = sheet.getRange(1, 1, 1, 7);
      headerRange.setBackground('#2563eb');
      headerRange.setFontColor('#ffffff');
      headerRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
    }

    if (action === 'test_connection') {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'success',
        message: 'Koneksi berhasil terhubung ke Google Sheets: ' + ss.getName() + ' (Sheet: ' + sheetName + ')'
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // Insert data absensi
    var rowsToInsert = [];
    var syncTime = new Date();
    var records = payload.data || [];

    for (var i = 0; i < records.length; i++) {
      var item = records[i];
      rowsToInsert.push([
        syncTime,
        "'" + item.enNoConverted, // Tambah tanda petik agar tidak diubah angka oleh Excel/Sheets
        item.dateTime,
        "'" + item.enNoOriginal,
        item.name || '',
        payload.originalFileName || '',
        item.rawLine || ''
      ]);
    }

    if (rowsToInsert.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rowsToInsert.length, 7).setValues(rowsToInsert);
    }

    return ContentService.createTextOutput(JSON.stringify({
      status: 'success',
      message: 'Berhasil menyimpan ' + rowsToInsert.length + ' data ke sheet ' + sheetName,
      totalInserted: rowsToInsert.length
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      status: 'error',
      message: 'Terjadi kesalahan: ' + err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({
    status: 'ok',
    message: 'TXT to CSV Google Apps Script Web App is active.'
  })).setMimeType(ContentService.MimeType.JSON);
}
`;

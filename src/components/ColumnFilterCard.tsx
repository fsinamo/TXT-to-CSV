import React, { useState } from 'react';
import { ColumnFilterConfig, DetectedColumn } from '../types';
import { convertEnNo, normalizeDateTime, isNoPrefix } from '../utils/parser';
import {
  Columns,
  CheckSquare,
  Square,
  ArrowLeft,
  ArrowRight,
  Settings2,
  ChevronDown,
  ChevronRight,
  Sparkles,
  SlidersHorizontal,
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  HelpCircle
} from 'lucide-react';

interface ColumnFilterCardProps {
  detectedColumns: DetectedColumn[];
  columnFilter: ColumnFilterConfig;
  onChangeColumnFilter: (newConfig: ColumnFilterConfig) => void;
  selectedPrefix: string;
  dateSeparator?: '-' | '/';
}

export const ColumnFilterCard: React.FC<ColumnFilterCardProps> = ({
  detectedColumns,
  columnFilter,
  onChangeColumnFilter,
  selectedPrefix,
  dateSeparator = '/',
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [showAdvancedMapping, setShowAdvancedMapping] = useState(false);

  if (detectedColumns.length === 0) {
    return null;
  }

  const selectedIds = columnFilter.selectedColumnIds || [];

  // Toggle individual column selection
  const handleToggleColumn = (colId: string) => {
    let next: string[];
    if (selectedIds.includes(colId)) {
      // Don't allow unselecting all columns (keep at least 1)
      if (selectedIds.length <= 1) {
        alert('Minimal harus ada 1 kolom yang dipilih untuk output CSV.');
        return;
      }
      next = selectedIds.filter(id => id !== colId);
    } else {
      next = [...selectedIds, colId];
    }

    onChangeColumnFilter({
      ...columnFilter,
      selectedColumnIds: next,
    });
  };

  // Move column left in output order
  const handleMoveLeft = (colId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const idx = selectedIds.indexOf(colId);
    if (idx <= 0) return;
    const next = [...selectedIds];
    const temp = next[idx - 1];
    next[idx - 1] = next[idx];
    next[idx] = temp;
    onChangeColumnFilter({
      ...columnFilter,
      selectedColumnIds: next,
    });
  };

  // Move column right in output order
  const handleMoveRight = (colId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const idx = selectedIds.indexOf(colId);
    if (idx < 0 || idx >= selectedIds.length - 1) return;
    const next = [...selectedIds];
    const temp = next[idx + 1];
    next[idx + 1] = next[idx];
    next[idx] = temp;
    onChangeColumnFilter({
      ...columnFilter,
      selectedColumnIds: next,
    });
  };

  // Preset 1: Default standard attendance [EnNo, DateTime]
  const handlePresetStandard = () => {
    const enNoCol = detectedColumns.find(c => c.id === columnFilter.enNoColumnId || c.role === 'enNo') || detectedColumns[0];
    const dtCol = detectedColumns.find(c => c.id === columnFilter.dateTimeColumnId || c.role === 'dateTime') || detectedColumns[detectedColumns.length - 1];
    
    const nextIds: string[] = [];
    if (enNoCol) nextIds.push(enNoCol.id);
    if (dtCol && dtCol.id !== enNoCol?.id) nextIds.push(dtCol.id);

    onChangeColumnFilter({
      ...columnFilter,
      selectedColumnIds: nextIds,
    });
  };

  // Preset 2: With Name [EnNo, Name, DateTime]
  const handlePresetWithName = () => {
    const enNoCol = detectedColumns.find(c => c.id === columnFilter.enNoColumnId || c.role === 'enNo');
    const nameCol = detectedColumns.find(c => c.role === 'name');
    const dtCol = detectedColumns.find(c => c.id === columnFilter.dateTimeColumnId || c.role === 'dateTime');

    const nextIds: string[] = [];
    if (enNoCol) nextIds.push(enNoCol.id);
    if (nameCol) nextIds.push(nameCol.id);
    if (dtCol && !nextIds.includes(dtCol.id)) nextIds.push(dtCol.id);

    // Fallback if some roles not detected
    if (nextIds.length === 0) {
      detectedColumns.slice(0, 3).forEach(c => nextIds.push(c.id));
    }

    onChangeColumnFilter({
      ...columnFilter,
      selectedColumnIds: nextIds,
    });
  };

  // Preset 3: All detected columns
  const handlePresetAll = () => {
    onChangeColumnFilter({
      ...columnFilter,
      selectedColumnIds: detectedColumns.map(c => c.id),
    });
  };

  // Get display names of active output columns
  const activeColumnLabels = selectedIds.map(id => {
    const col = detectedColumns.find(c => c.id === id);
    return col ? col.label.split(' ')[0] : id;
  });

  return (
    <div className="bg-slate-50 border-2 border-slate-300 rounded-lg overflow-hidden transition-all shadow-xs">
      
      {/* Header Bar */}
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center space-x-2.5">
          <div className="w-7 h-7 rounded bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs shrink-0">
            <Columns className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                Filter Kolom Data Sumber (.txt)
              </span>
              <span className="px-2 py-0.2 text-[9px] font-mono font-bold rounded bg-blue-100 text-blue-800 uppercase">
                {selectedIds.length} dari {detectedColumns.length} Kolom Diambil
              </span>
            </div>
            <p className="text-[10px] font-mono text-slate-500">
              Pilih dan atur kolom apa saja dari file .txt yang akan diekspor ke CSV &bull;{' '}
              <strong className="text-blue-700">Urutan: [{activeColumnLabels.join(' &rarr; ')}]</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 self-end sm:self-center">
          <button
            type="button"
            onClick={() => setShowAdvancedMapping(!showAdvancedMapping)}
            className={`px-2.5 py-1 text-[11px] font-bold rounded flex items-center space-x-1 transition-colors cursor-pointer ${
              showAdvancedMapping
                ? 'bg-slate-800 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
            title="Pengaturan pemetaan EnNo & DateTime"
          >
            <Settings2 className="w-3 h-3" />
            <span>Pemetaan</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
            title={isExpanded ? 'Sembunyikan filter kolom' : 'Tampilkan filter kolom'}
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 space-y-4 bg-slate-50 border-t border-slate-100">
          
          {/* Quick Preset Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
            <span className="text-[11px] font-mono text-slate-500 font-bold uppercase">
              Preset Pilihan Kolom:
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handlePresetStandard}
                className="px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 hover:bg-blue-50 hover:text-blue-700 rounded text-slate-700 transition-colors uppercase tracking-wider cursor-pointer"
              >
                Standar [ EnNo + DateTime ]
              </button>
              <button
                type="button"
                onClick={handlePresetWithName}
                className="px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 hover:bg-blue-50 hover:text-blue-700 rounded text-slate-700 transition-colors uppercase tracking-wider cursor-pointer"
              >
                + Nama [ EnNo + Nama + DateTime ]
              </button>
              <button
                type="button"
                onClick={handlePresetAll}
                className="px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 hover:bg-blue-50 hover:text-blue-700 rounded text-slate-700 transition-colors uppercase tracking-wider cursor-pointer"
              >
                Semua Kolom
              </button>
            </div>
          </div>

          {/* Interactive Column Grid with Sample Value and Ordering */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              Daftar Kolom Terdeteksi &bull; Centang kolom yang ingin dimasukkan ke CSV:
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {detectedColumns.map((col) => {
                const isSelected = selectedIds.includes(col.id);
                const orderIndex = selectedIds.indexOf(col.id);
                const isEnNo = col.id === columnFilter.enNoColumnId || col.role === 'enNo';
                const isDateTime = col.id === columnFilter.dateTimeColumnId || col.role === 'dateTime';

                return (
                  <div
                    key={col.id}
                    onClick={() => handleToggleColumn(col.id)}
                    className={`p-3 rounded-lg border-2 transition-all cursor-pointer select-none relative flex flex-col justify-between space-y-2 ${
                      isSelected
                        ? 'bg-white border-blue-600 shadow-xs ring-1 ring-blue-500/30'
                        : 'bg-slate-100/70 border-slate-200 hover:border-slate-300 text-slate-500'
                    }`}
                  >
                    {/* Top Row: Checkbox, Name, and Order badge */}
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex items-center space-x-2 overflow-hidden">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleColumn(col.id);
                          }}
                          className="text-blue-600 focus:outline-none cursor-pointer shrink-0"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                        <div className="truncate">
                          <p className={`text-xs font-bold font-mono truncate ${isSelected ? 'text-slate-900' : 'text-slate-600'}`}>
                            {col.label}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            Kolom #{col.index + 1}
                          </p>
                        </div>
                      </div>

                      {isSelected && (
                        <span className="text-[10px] font-mono font-bold bg-blue-600 text-white px-1.5 py-0.2 rounded shrink-0">
                          Urutan #{orderIndex + 1}
                        </span>
                      )}
                    </div>

                    {/* Middle Row: Sample Data Preview */}
                    <div className="bg-slate-50 border border-slate-200/80 p-1.5 rounded font-mono text-[11px] truncate">
                      <span className="text-slate-400 text-[10px] mr-1">Sample:</span>
                      {isEnNo ? (
                        isNoPrefix(selectedPrefix) ? (
                          <span>
                            <span className="text-emerald-700 font-bold">{col.sampleValue || '-'}</span>
                            <span className="text-[9px] text-slate-400 ml-1">(Apa Adanya)</span>
                          </span>
                        ) : (
                          <span>
                            <strong className="text-emerald-600">{convertEnNo(col.sampleValue, selectedPrefix, 9).substring(0, selectedPrefix.length)}</strong>
                            <span className="text-slate-800 font-medium">{convertEnNo(col.sampleValue, selectedPrefix, 9).substring(selectedPrefix.length)}</span>
                            <span className="text-[9px] text-slate-400 ml-1">(9 digit)</span>
                          </span>
                        )
                      ) : isDateTime ? (
                        <span className="text-blue-700 font-medium">
                          {normalizeDateTime(col.sampleValue, dateSeparator) || col.sampleValue || '-'}
                        </span>
                      ) : (
                        <span className="text-slate-700 font-medium">{col.sampleValue || '-'}</span>
                      )}
                    </div>

                    {/* Bottom Row: Role Tag & Reorder Arrows */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                      <div className="flex items-center space-x-1">
                        {isEnNo && (
                          <span className="text-[9px] font-mono font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">
                            {isNoPrefix(selectedPrefix) ? 'EnNo (Apa Adanya)' : 'EnNo (Digit 1 Diganti)'}
                          </span>
                        )}
                        {isDateTime && (
                          <span className="text-[9px] font-mono font-bold bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded">
                            DateTime (Waktu)
                          </span>
                        )}
                        {!isEnNo && !isDateTime && col.role !== 'other' && (
                          <span className="text-[9px] font-mono bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded uppercase">
                            {col.role}
                          </span>
                        )}
                      </div>

                      {/* Reorder Buttons */}
                      {isSelected && selectedIds.length > 1 && (
                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            disabled={orderIndex === 0}
                            onClick={(e) => handleMoveLeft(col.id, e)}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700 cursor-pointer transition-colors"
                            title="Geser posisi kolom ke kiri"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={orderIndex === selectedIds.length - 1}
                            onClick={(e) => handleMoveRight(col.id, e)}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700 cursor-pointer transition-colors"
                            title="Geser posisi kolom ke kanan"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>
          </div>

          {/* ADVANCED COLUMN MAPPING PANEL */}
          {showAdvancedMapping && (
            <div className="p-4 bg-white border border-slate-300 rounded-lg space-y-3 font-mono text-xs shadow-inner">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="font-bold uppercase tracking-wider text-slate-800 flex items-center space-x-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
                  <span>Pengaturan Pemetaan Kolom Sumber &amp; Delimiter Input</span>
                </span>
                <span className="text-[10px] text-slate-400">Penting untuk mesin absensi format non-standar</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* EnNo Column Mapping */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Kolom EnNo (Nomor Absen / PIN):
                  </label>
                  <select
                    value={columnFilter.enNoColumnId}
                    onChange={(e) => onChangeColumnFilter({ ...columnFilter, enNoColumnId: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold focus:border-blue-600 outline-none cursor-pointer"
                  >
                    {detectedColumns.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.label} (Sample: {c.sampleValue})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {isNoPrefix(selectedPrefix)
                      ? 'Diambil apa adanya sesuai data asli di berkas .txt.'
                      : `Digit 1 akan diganti dengan [${selectedPrefix}].`}
                  </p>
                </div>

                {/* DateTime Column Mapping */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Kolom DateTime (Waktu Absensi):
                  </label>
                  <select
                    value={columnFilter.dateTimeColumnId}
                    onChange={(e) => onChangeColumnFilter({ ...columnFilter, dateTimeColumnId: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold focus:border-blue-600 outline-none cursor-pointer"
                  >
                    {detectedColumns.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.label} (Sample: {c.sampleValue})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 mt.0.5">Digunakan untuk filter tanggal &amp; format waktu.</p>
                </div>

                {/* Input Delimiter Strategy */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Format Pemisah File Input .txt:
                  </label>
                  <select
                    value={columnFilter.inputDelimiter}
                    onChange={(e) => onChangeColumnFilter({ ...columnFilter, inputDelimiter: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold focus:border-blue-600 outline-none cursor-pointer"
                  >
                    <option value="auto">Deteksi Otomatis (Auto-Detect)</option>
                    <option value="tab">Tab Delimited (\t)</option>
                    <option value="multispace">Spasi Ganda / Multi-Space</option>
                    <option value="comma">Koma ( , )</option>
                    <option value="semicolon">Titik Koma ( ; )</option>
                    <option value="pipe">Pipe ( | )</option>
                  </select>
                </div>
              </div>

              {/* Header row toggle */}
              <div className="flex items-center space-x-2 pt-2 border-t border-slate-100">
                <input
                  type="checkbox"
                  id="hasHeaderRowCheckbox"
                  checked={columnFilter.hasHeaderRow}
                  onChange={(e) => onChangeColumnFilter({ ...columnFilter, hasHeaderRow: e.target.checked })}
                  className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
                <label htmlFor="hasHeaderRowCheckbox" className="text-xs text-slate-700 font-medium cursor-pointer">
                  Baris pertama pada file .txt adalah Judul Kolom (Header) dan harus dilewati dari data absensi
                </label>
              </div>

            </div>
          )}

        </div>
      )}

    </div>
  );
};

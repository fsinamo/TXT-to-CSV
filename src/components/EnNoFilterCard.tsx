import React, { useState, useMemo } from 'react';
import { EnNoFilterSelection } from '../types';
import { isNoPrefix } from '../utils/parser';
import {
  Hash,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Square,
  MinusSquare,
  Search,
  ListFilter,
  Check
} from 'lucide-react';

interface AvailableEnNoItem {
  enNo: string;
  convertedEnNo: string;
  name?: string;
  count: number;
}

interface EnNoFilterCardProps {
  availableEnNos: AvailableEnNoItem[];
  enNoFilter: EnNoFilterSelection;
  onChangeFilter: (newFilter: EnNoFilterSelection) => void;
  selectedPrefix: string;
  totalRowsCount: number;
  filteredRowsCount: number;
}

export const EnNoFilterCard: React.FC<EnNoFilterCardProps> = ({
  availableEnNos,
  enNoFilter,
  onChangeFilter,
  selectedPrefix,
  totalRowsCount,
  filteredRowsCount,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualText, setManualText] = useState('');
  const [manualFeedback, setManualFeedback] = useState<string | null>(null);

  const allEnNos = useMemo(() => availableEnNos.map(item => item.enNo), [availableEnNos]);
  const selectedSet = useMemo(() => new Set(enNoFilter.selectedEnNos || []), [enNoFilter.selectedEnNos]);

  const isAllSelected = allEnNos.length > 0 && allEnNos.every(k => selectedSet.has(k));
  const isPartiallySelected = allEnNos.some(k => selectedSet.has(k)) && !isAllSelected;

  const visibleItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return availableEnNos;
    return availableEnNos.filter((item) =>
      item.enNo.toLowerCase().includes(q) ||
      item.convertedEnNo.toLowerCase().includes(q) ||
      (item.name && item.name.toLowerCase().includes(q))
    );
  }, [availableEnNos, searchTerm]);

  const setModeAll = () => {
    onChangeFilter({
      enabled: false,
      selectedEnNos: [...allEnNos],
    });
    setManualFeedback(null);
  };

  const setModeSpecific = () => {
    if (enNoFilter.enabled) return;
    const validExisting = (enNoFilter.selectedEnNos || []).filter(id => allEnNos.includes(id));
    onChangeFilter({
      enabled: true,
      selectedEnNos: validExisting.length > 0 ? validExisting : [...allEnNos],
    });
    setIsExpanded(true);
  };

  const selectAllEnNos = () => {
    onChangeFilter({
      enabled: true,
      selectedEnNos: [...allEnNos],
    });
    setManualFeedback(null);
  };

  const clearAllEnNos = () => {
    onChangeFilter({
      enabled: true,
      selectedEnNos: [],
    });
    setManualFeedback(null);
  };

  const selectVisibleOnly = () => {
    onChangeFilter({
      enabled: true,
      selectedEnNos: visibleItems.map(item => item.enNo),
    });
    setManualFeedback(null);
  };

  const toggleSingleEnNo = (enNo: string) => {
    const next = new Set(enNoFilter.enabled ? selectedSet : allEnNos);
    if (next.has(enNo)) {
      next.delete(enNo);
    } else {
      next.add(enNo);
    }

    onChangeFilter({
      enabled: true,
      selectedEnNos: Array.from(next),
    });
    setManualFeedback(null);
  };

  const handleApplyManualInput = () => {
    const tokens = manualText
      .split(/[\s,;]+/)
      .map(t => t.trim())
      .filter(Boolean);

    if (tokens.length === 0) {
      setManualFeedback('Masukkan minimal satu nomor absen (pisahkan dengan koma, spasi, atau baris baru).');
      return;
    }

    const matched = new Set<string>();
    const unmatched: string[] = [];

    tokens.forEach((token) => {
      const normalizedTokenNum = /^\d+$/.test(token) ? token.replace(/^0+/, '') || '0' : null;
      let foundAny = false;

      availableEnNos.forEach((item) => {
        const rawMatch = item.enNo === token;
        const convertedMatch = item.convertedEnNo === token;
        const numericMatch =
          normalizedTokenNum !== null &&
          /^\d+$/.test(item.enNo) &&
          ((item.enNo.replace(/^0+/, '') || '0') === normalizedTokenNum);

        if (rawMatch || convertedMatch || numericMatch) {
          matched.add(item.enNo);
          foundAny = true;
        }
      });

      if (!foundAny) {
        unmatched.push(token);
      }
    });

    onChangeFilter({
      enabled: true,
      selectedEnNos: Array.from(matched),
    });

    if (unmatched.length > 0) {
      setManualFeedback(
        `${matched.size} nomor cocok dipilih. Tidak ditemukan: ${unmatched.slice(0, 5).join(', ')}${unmatched.length > 5 ? '...' : ''}.`
      );
    } else {
      setManualFeedback(`${matched.size} nomor absen berhasil dipilih.`);
    }
  };

  if (availableEnNos.length === 0) {
    return null;
  }

  const rawMode = isNoPrefix(selectedPrefix);

  return (
    <div className="bg-slate-50 border-2 border-slate-300 rounded-lg overflow-hidden transition-all shadow-xs">

      {/* Header Bar with Mode Switch (Semua / Tertentu) */}
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center space-x-2.5">
          <div className={`w-7 h-7 rounded flex items-center justify-center font-bold transition-colors shrink-0 ${
            enNoFilter.enabled ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-200 text-slate-700'
          }`}>
            <Hash className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                Filter Nomor Absen (EnNo)
              </span>
              <span className={`px-2 py-0.2 text-[9px] font-mono font-bold rounded uppercase ${
                enNoFilter.enabled ? 'bg-teal-600 text-white' : 'bg-slate-200 text-slate-700'
              }`}>
                {enNoFilter.enabled ? `${selectedSet.size} Dipilih` : 'Semua Nomor'}
              </span>
            </div>
            <p className="text-[10px] font-mono text-slate-500">
              Pilih semua nomor absen atau nomor tertentu saja &bull;{' '}
              <strong className="text-teal-700">{filteredRowsCount} dari {totalRowsCount} baris terpilih</strong>
            </p>
          </div>
        </div>

        {/* Mode Toggle: Semua vs Tertentu & Expand Trigger */}
        <div className="flex items-center space-x-2 self-end sm:self-center">
          <div className="flex items-center bg-slate-100 p-0.5 rounded border border-slate-200 text-[11px] font-bold uppercase tracking-wider">
            <button
              type="button"
              onClick={setModeAll}
              className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                !enNoFilter.enabled
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Ambil semua nomor absen"
            >
              Semua
            </button>
            <button
              type="button"
              onClick={setModeSpecific}
              className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                enNoFilter.enabled
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Filter nomor absen tertentu saja"
            >
              Tertentu
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
            title={isExpanded ? 'Sembunyikan filter nomor absen' : 'Tampilkan filter nomor absen'}
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expandable EnNo Selection Panel */}
      {isExpanded && (
        <div className="p-4 space-y-3 bg-slate-50 border-t border-slate-100">

          {/* Quick Actions & Search Strip */}
          <div className="flex flex-col sm:flex-row gap-2 items-center justify-between">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nomor absen / nama..."
                className="w-full text-xs font-mono pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded outline-none focus:ring-1 focus:ring-teal-500"
              />
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end flex-wrap">
              <button
                type="button"
                onClick={() => setShowManualInput(v => !v)}
                className={`px-2.5 py-1 text-[11px] font-bold border rounded transition-colors uppercase tracking-wider cursor-pointer flex items-center space-x-1 ${
                  showManualInput
                    ? 'bg-teal-600 border-teal-600 text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-teal-50 hover:text-teal-700'
                }`}
                title="Masukkan daftar nomor absen secara manual"
              >
                <ListFilter className="w-3 h-3" />
                <span>Input Cepat</span>
              </button>
              <button
                type="button"
                onClick={selectAllEnNos}
                className="px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 hover:bg-teal-50 hover:text-teal-700 rounded text-slate-700 transition-colors uppercase tracking-wider cursor-pointer"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                onClick={clearAllEnNos}
                className="px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 hover:bg-rose-50 hover:text-rose-700 rounded text-slate-700 transition-colors uppercase tracking-wider cursor-pointer"
              >
                Hapus Semua
              </button>
            </div>
          </div>

          {/* Optional Quick Manual Entry */}
          {showManualInput && (
            <div className="p-3 bg-white border border-teal-200 rounded space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-teal-800">
                Ketik / Tempel Nomor Absen (EnNo) yang ingin dipilih:
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <textarea
                  rows={2}
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="Contoh: 45, 114, 000000043"
                  className="flex-1 text-xs font-mono p-2 bg-slate-50 border border-slate-300 rounded outline-none focus:bg-white focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={handleApplyManualInput}
                  className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-1 shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Terapkan</span>
                </button>
              </div>
              {manualFeedback && (
                <p className="text-[11px] font-mono text-teal-800">{manualFeedback}</p>
              )}
            </div>
          )}

          {/* Scrollable Checkbox List */}
          <div className="border border-slate-300 rounded bg-white max-h-60 overflow-y-auto p-2 font-mono text-xs shadow-inner">
            {/* Select All root checkbox */}
            <div className="flex items-center space-x-2 p-1.5 hover:bg-slate-100 rounded cursor-pointer border-b border-slate-100 font-bold text-slate-900 select-none">
              <button
                type="button"
                onClick={() => (enNoFilter.enabled && isAllSelected ? clearAllEnNos() : selectAllEnNos())}
                className="text-teal-600 focus:outline-none cursor-pointer"
              >
                {!enNoFilter.enabled || isAllSelected ? (
                  <CheckSquare className="w-4 h-4 text-teal-600" />
                ) : isPartiallySelected ? (
                  <MinusSquare className="w-4 h-4 text-teal-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
              </button>
              <span
                onClick={() => (enNoFilter.enabled && isAllSelected ? clearAllEnNos() : selectAllEnNos())}
                className="flex-1 cursor-pointer"
              >
                (Pilih Semua Nomor Absen)
              </span>
              {searchTerm.trim() && visibleItems.length > 0 && (
                <button
                  type="button"
                  onClick={selectVisibleOnly}
                  className="text-[10px] font-bold text-teal-700 hover:underline uppercase cursor-pointer mr-2"
                >
                  Hanya Hasil Cari ({visibleItems.length})
                </button>
              )}
              <span className="text-[10px] text-slate-400 font-normal">
                {enNoFilter.enabled ? `${selectedSet.size} dari ${allEnNos.length} EnNo` : `${allEnNos.length} EnNo`}
              </span>
            </div>

            {/* Individual EnNo rows */}
            <div className="space-y-0.5 mt-1">
              {visibleItems.map((item) => {
                const isSelected = !enNoFilter.enabled || selectedSet.has(item.enNo);
                const showConverted = !rawMode && item.convertedEnNo !== item.enNo;

                return (
                  <div
                    key={item.enNo}
                    onClick={() => toggleSingleEnNo(item.enNo)}
                    className={`flex items-center space-x-2 py-1 px-2 rounded cursor-pointer select-none transition-colors ${
                      enNoFilter.enabled && isSelected
                        ? 'bg-teal-50/80 text-teal-950 font-medium'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSingleEnNo(item.enNo);
                      }}
                      className="text-teal-600 focus:outline-none cursor-pointer shrink-0"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-3.5 h-3.5 text-teal-600" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0 flex items-center flex-wrap gap-x-2 gap-y-0.5">
                      <span className="font-bold text-slate-900">{item.enNo}</span>
                      {showConverted && (
                        <span className="text-[10px] text-emerald-700">
                          &rarr; {item.convertedEnNo}
                        </span>
                      )}
                      {item.name && (
                        <span className="text-[11px] text-slate-500 truncate">
                          ({item.name})
                        </span>
                      )}
                    </div>

                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                      {item.count} log
                    </span>
                  </div>
                );
              })}

              {visibleItems.length === 0 && (
                <div className="p-3 text-center text-slate-400 text-xs">
                  Tidak ada nomor absen yang cocok dengan pencarian &ldquo;{searchTerm}&rdquo;.
                </div>
              )}
            </div>
          </div>

          {/* Summary line */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
            <span>
              Status Filter EnNo:{' '}
              <strong className="text-slate-800">
                {enNoFilter.enabled
                  ? `Tertentu (${selectedSet.size} dari ${allEnNos.length} nomor absen)`
                  : `Semua Nomor Absen (${allEnNos.length} nomor)`}
              </strong>{' '}
              ({filteredRowsCount} baris siap dikonversi ke CSV)
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

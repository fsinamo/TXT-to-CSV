import React, { useState, useMemo } from 'react';
import { DateFilterSelection } from '../types';
import { MONTH_NAMES_ID } from '../utils/parser';
import {
  Calendar,
  Filter,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Square,
  MinusSquare,
  Search,
  RotateCcw,
  Check,
  X,
  SlidersHorizontal,
  CalendarRange
} from 'lucide-react';

interface AvailableDateItem {
  dateKey: string; // YYYY-MM-DD
  displayDate: string; // DD/MM/YYYY
  year: string;
  month: string;
  day: string;
  count: number;
}

interface DateTimeFilterCardProps {
  availableDates: AvailableDateItem[];
  dateFilter: DateFilterSelection;
  onChangeFilter: (newFilter: DateFilterSelection) => void;
  totalRowsCount: number;
  filteredRowsCount: number;
}

export const DateTimeFilterCard: React.FC<DateTimeFilterCardProps> = ({
  availableDates,
  dateFilter,
  onChangeFilter,
  totalRowsCount,
  filteredRowsCount,
}) => {
  const [isExpanded, setIsExpanded] = useState(dateFilter.enabled);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedYears, setExpandedYears] = useState<Record<string, boolean>>({ '2025': true, '2026': true });
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});

  // Group available dates into Year -> Month -> Dates hierarchy (like Excel Column Filter)
  const hierarchy = useMemo(() => {
    const tree: Record<string, Record<string, AvailableDateItem[]>> = {};

    availableDates.forEach((item) => {
      const year = item.year;
      const monthKey = `${item.year}-${item.month}`;

      if (!tree[year]) tree[year] = {};
      if (!tree[year][monthKey]) tree[year][monthKey] = [];

      tree[year][monthKey].push(item);
    });

    return tree;
  }, [availableDates]);

  const allDateKeys = useMemo(() => availableDates.map(d => d.dateKey), [availableDates]);
  const selectedSet = useMemo(() => new Set(dateFilter.selectedDateKeys), [dateFilter.selectedDateKeys]);

  const isAllSelected = allDateKeys.length > 0 && allDateKeys.every(k => selectedSet.has(k));
  const isPartiallySelected = allDateKeys.some(k => selectedSet.has(k)) && !isAllSelected;

  const toggleAll = (select: boolean) => {
    onChangeFilter({
      ...dateFilter,
      enabled: select ? true : false,
      selectedDateKeys: select ? [...allDateKeys] : [],
    });
  };

  const toggleSingleDate = (dateKey: string) => {
    const next = new Set(selectedSet);
    if (next.has(dateKey)) {
      next.delete(dateKey);
    } else {
      next.add(dateKey);
    }

    const nextArr = Array.from(next);
    onChangeFilter({
      ...dateFilter,
      enabled: nextArr.length < allDateKeys.length, // if not all are selected, filter is active
      selectedDateKeys: nextArr,
    });
  };

  const toggleMonth = (monthKey: string, dates: AvailableDateItem[]) => {
    const monthKeys = dates.map(d => d.dateKey);
    const allInMonthSelected = monthKeys.every(k => selectedSet.has(k));

    const next = new Set(selectedSet);
    if (allInMonthSelected) {
      monthKeys.forEach(k => next.delete(k));
    } else {
      monthKeys.forEach(k => next.add(k));
    }

    const nextArr = Array.from(next);
    onChangeFilter({
      ...dateFilter,
      enabled: nextArr.length < allDateKeys.length,
      selectedDateKeys: nextArr,
    });
  };

  const toggleYear = (year: string) => {
    const yearMonths = hierarchy[year] || {};
    const yearDates: AvailableDateItem[] = (Object.values(yearMonths) as AvailableDateItem[][]).flat();
    const yearKeys = yearDates.map(d => d.dateKey);
    const allInYearSelected = yearKeys.every(k => selectedSet.has(k));

    const next = new Set(selectedSet);
    if (allInYearSelected) {
      yearKeys.forEach(k => next.delete(k));
    } else {
      yearKeys.forEach(k => next.add(k));
    }

    const nextArr = Array.from(next);
    onChangeFilter({
      ...dateFilter,
      enabled: nextArr.length < allDateKeys.length,
      selectedDateKeys: nextArr,
    });
  };

  const toggleYearExpand = (year: string) => {
    setExpandedYears(prev => ({ ...prev, [year]: !prev[year] }));
  };

  const toggleMonthExpand = (monthKey: string) => {
    setExpandedMonths(prev => ({ ...prev, [monthKey]: !prev[monthKey] }));
  };

  const handleResetFilter = () => {
    onChangeFilter({
      enabled: false,
      selectedDateKeys: [...allDateKeys],
    });
  };

  const getMonthName = (monthStr: string) => {
    const num = parseInt(monthStr, 10);
    return MONTH_NAMES_ID[num - 1] || monthStr;
  };

  if (availableDates.length === 0) {
    return null;
  }

  return (
    <div className="bg-slate-50 border-2 border-slate-200 rounded-lg overflow-hidden transition-all shadow-xs">
      {/* Header Bar with Toggle */}
      <div
        className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between cursor-pointer select-none hover:bg-slate-50/80 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center space-x-2.5">
          <div className={`w-7 h-7 rounded flex items-center justify-center font-bold transition-colors ${
            dateFilter.enabled ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-200 text-slate-700'
          }`}>
            <Filter className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                Filter Field DateTime (Excel-Style)
              </span>
              {dateFilter.enabled && (
                <span className="px-2 py-0.2 bg-blue-600 text-white text-[9px] font-mono font-bold rounded uppercase">
                  Filter Aktif
                </span>
              )}
            </div>
            <p className="text-[10px] font-mono text-slate-500">
              Pilih tahun, bulan, atau tanggal tertentu untuk diekspor ke CSV &bull;{' '}
              <strong className="text-blue-700">{filteredRowsCount} dari {totalRowsCount} baris</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {dateFilter.enabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleResetFilter();
              }}
              className="text-[10px] font-bold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded transition-colors uppercase flex items-center space-x-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filter</span>
            </button>
          )}

          <button
            type="button"
            className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Excel Column Filter Tree */}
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
                placeholder="Cari tanggal / bulan..."
                className="w-full text-xs font-mono pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => toggleAll(true)}
                className="px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 hover:bg-blue-50 hover:text-blue-700 rounded text-slate-700 transition-colors uppercase tracking-wider"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                onClick={() => toggleAll(false)}
                className="px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 hover:bg-rose-50 hover:text-rose-700 rounded text-slate-700 transition-colors uppercase tracking-wider"
              >
                Hapus Semua
              </button>
            </div>
          </div>

          {/* Excel-style Treeview Container */}
          <div className="border border-slate-300 rounded bg-white max-h-64 overflow-y-auto p-2 font-mono text-xs shadow-inner">
            
            {/* Select All root checkbox */}
            <div className="flex items-center space-x-2 p-1.5 hover:bg-slate-100 rounded cursor-pointer border-b border-slate-100 font-bold text-slate-900 select-none">
              <button
                type="button"
                onClick={() => toggleAll(!isAllSelected)}
                className="text-blue-600 focus:outline-none"
              >
                {isAllSelected ? (
                  <CheckSquare className="w-4 h-4 text-blue-600" />
                ) : isPartiallySelected ? (
                  <MinusSquare className="w-4 h-4 text-blue-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
              </button>
              <span onClick={() => toggleAll(!isAllSelected)} className="flex-1">
                (Pilih Semua Data Absensi)
              </span>
              <span className="text-[10px] text-slate-400 font-normal">
                {allDateKeys.length} Tanggal ({totalRowsCount} Baris)
              </span>
            </div>

            {/* Hierarchical Year -> Month -> Dates */}
            <div className="space-y-1 mt-1 pl-2">
              {Object.keys(hierarchy).map((year) => {
                const yearMonths = hierarchy[year] || {};
                const yearDates: AvailableDateItem[] = (Object.values(yearMonths) as AvailableDateItem[][]).flat();
                const yearKeys = yearDates.map(d => d.dateKey);
                const isYearAllSelected = yearKeys.every(k => selectedSet.has(k));
                const isYearPartiallySelected = yearKeys.some(k => selectedSet.has(k)) && !isYearAllSelected;
                const isYearOpen = expandedYears[year] ?? true;

                return (
                  <div key={year} className="space-y-1">
                    {/* Year level */}
                    <div className="flex items-center space-x-2 py-1 px-1.5 hover:bg-slate-50 rounded select-none font-bold text-slate-800">
                      <button
                        type="button"
                        onClick={() => toggleYearExpand(year)}
                        className="text-slate-400 hover:text-slate-700 focus:outline-none p-0.5"
                      >
                        {isYearOpen ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleYear(year)}
                        className="text-blue-600 focus:outline-none"
                      >
                        {isYearAllSelected ? (
                          <CheckSquare className="w-4 h-4 text-blue-600" />
                        ) : isYearPartiallySelected ? (
                          <MinusSquare className="w-4 h-4 text-blue-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                      </button>

                      <span
                        onClick={() => toggleYear(year)}
                        className="flex-1 cursor-pointer"
                      >
                        Tahun {year}
                      </span>
                      <span className="text-[10px] text-slate-400 font-normal">
                        ({yearDates.reduce((acc, d) => acc + d.count, 0)} baris)
                      </span>
                    </div>

                    {/* Months level */}
                    {isYearOpen && (
                      <div className="pl-6 space-y-1 border-l-2 border-slate-100 ml-2">
                        {Object.keys(yearMonths).map((monthKey) => {
                          const dates = yearMonths[monthKey];
                          const monthKeys = dates.map(d => d.dateKey);
                          const isMonthAllSelected = monthKeys.every(k => selectedSet.has(k));
                          const isMonthPartiallySelected = monthKeys.some(k => selectedSet.has(k)) && !isMonthAllSelected;
                          const monthNumber = dates[0]?.month || '01';
                          const monthLabel = `${getMonthName(monthNumber)} ${year}`;
                          const isMonthOpen = expandedMonths[monthKey] ?? true;

                          // Filter by search if active
                          const visibleDates = searchTerm
                            ? dates.filter(d => d.displayDate.includes(searchTerm) || d.dateKey.includes(searchTerm) || monthLabel.toLowerCase().includes(searchTerm.toLowerCase()))
                            : dates;

                          if (searchTerm && visibleDates.length === 0) {
                            return null;
                          }

                          return (
                            <div key={monthKey} className="space-y-0.5">
                              {/* Month row */}
                              <div className="flex items-center space-x-2 py-0.5 px-1.5 hover:bg-slate-50 rounded select-none text-slate-700 font-semibold">
                                <button
                                  type="button"
                                  onClick={() => toggleMonthExpand(monthKey)}
                                  className="text-slate-400 hover:text-slate-700 focus:outline-none p-0.5"
                                >
                                  {isMonthOpen ? (
                                    <ChevronDown className="w-3 h-3" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => toggleMonth(monthKey, dates)}
                                  className="text-blue-600 focus:outline-none"
                                >
                                  {isMonthAllSelected ? (
                                    <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
                                  ) : isMonthPartiallySelected ? (
                                    <MinusSquare className="w-3.5 h-3.5 text-blue-600" />
                                  ) : (
                                    <Square className="w-3.5 h-3.5 text-slate-400" />
                                  )}
                                </button>

                                <span
                                  onClick={() => toggleMonth(monthKey, dates)}
                                  className="flex-1 cursor-pointer text-xs"
                                >
                                  Bulan {monthLabel}
                                </span>
                                <span className="text-[10px] text-slate-400 font-normal">
                                  ({dates.reduce((acc, d) => acc + d.count, 0)} baris)
                                </span>
                              </div>

                              {/* Dates level */}
                              {isMonthOpen && (
                                <div className="pl-6 space-y-0.5 border-l border-slate-200 ml-2">
                                  {visibleDates.map((item) => {
                                    const isDateSelected = selectedSet.has(item.dateKey);

                                    return (
                                      <div
                                        key={item.dateKey}
                                        onClick={() => toggleSingleDate(item.dateKey)}
                                        className={`flex items-center space-x-2 py-0.5 px-2 rounded cursor-pointer select-none transition-colors ${
                                          isDateSelected ? 'bg-blue-50/70 text-blue-950 font-medium' : 'text-slate-600 hover:bg-slate-100'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleSingleDate(item.dateKey);
                                          }}
                                          className="text-blue-600 focus:outline-none"
                                        >
                                          {isDateSelected ? (
                                            <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
                                          ) : (
                                            <Square className="w-3.5 h-3.5 text-slate-400" />
                                          )}
                                        </button>

                                        <span className="flex-1">
                                          Tanggal {item.displayDate} ({item.day} {getMonthName(item.month)})
                                        </span>
                                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white border border-slate-200 text-slate-600">
                                          {item.count} log absensi
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick preset buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
            <span>
              Status Filter: <strong className="text-slate-800">{selectedSet.size} dari {allDateKeys.length} tanggal</strong> diikutsertakan
            </span>
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Terapkan &amp; Tutup
              </button>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};

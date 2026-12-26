'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Filter,
  Landmark,
  Layers,
  MapPin,
  Search,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  parseBatchInput,
  ParsedIdentifier,
  SAMPLE_BATCH_INPUT,
} from '@/lib/cinParser';

type FilterMode = 'all' | 'valid' | 'invalid';

const PAGE_SIZE = 100;

export default function CinCheckerPage() {
  const [rawInput, setRawInput] = useState<string>('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedResults = useMemo(() => {
    if (!rawInput.trim()) return [];
    return parseBatchInput(rawInput);
  }, [rawInput]);

  const stats = useMemo(() => {
    let valid = 0;
    let invalid = 0;
    let companies = 0;
    let llps = 0;

    for (const item of parsedResults) {
      if (item.isValid) valid += 1;
      else invalid += 1;

      if (item.entityKind === 'Company') companies += 1;
      else if (item.entityKind === 'LLP') llps += 1;
    }

    return {
      total: parsedResults.length,
      valid,
      invalid,
      companies,
      llps,
    };
  }, [parsedResults]);

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return parsedResults.filter((item) => {
      if (filterMode === 'valid' && !item.isValid) return false;
      if (filterMode === 'invalid' && item.isValid) return false;

      if (!q) return true;
      return (
        item.normalized.toLowerCase().includes(q) ||
        (item.stateName && item.stateName.toLowerCase().includes(q)) ||
        (item.companyType && item.companyType.toLowerCase().includes(q)) ||
        (item.industryHint && item.industryHint.toLowerCase().includes(q)) ||
        (item.errorReason && item.errorReason.toLowerCase().includes(q))
      );
    });
  }, [parsedResults, filterMode, searchQuery]);

  const visibleResults = useMemo(() => {
    return filteredResults.slice(0, visibleLimit);
  }, [filteredResults, visibleLimit]);

  const handleInputChange = (val: string) => {
    setRawInput(val);
    setVisibleLimit(PAGE_SIZE);
  };

  const handleLoadSample = () => {
    setRawInput(SAMPLE_BATCH_INPUT);
    setFilterMode('all');
    setSearchQuery('');
    setVisibleLimit(PAGE_SIZE);
  };

  const handleClear = () => {
    setRawInput('');
    setFilterMode('all');
    setSearchQuery('');
    setVisibleLimit(PAGE_SIZE);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || '');
      const rawRows = content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (rawRows.length === 0) return;

      const splitCells = (row: string) =>
        row.split(',').map((cell) => cell.trim().replace(/^["']+|["']+$/g, '').trim());

      const firstRowCells = splitCells(rawRows[0]);
      const headerNames = ['cin', 'llpin', 'input', 'normalized', 'identifier', 'company_cin'];
      const matchedHeaderIdx = firstRowCells.findIndex((cell) =>
        headerNames.includes(cell.toLowerCase())
      );

      let targetColIndex = 0;
      let startRow = 0;

      if (matchedHeaderIdx !== -1) {
        targetColIndex = matchedHeaderIdx;
        startRow = 1;
      } else if (firstRowCells.length > 1) {
        const candidateIdx = firstRowCells.findIndex(
          (cell) => /^[A-Za-z0-9-]{7,25}$/.test(cell) && !/^\d+$/.test(cell)
        );
        if (candidateIdx !== -1) {
          targetColIndex = candidateIdx;
        }
      }

      const extracted = rawRows
        .slice(startRow)
        .map((row) => {
          const cells = splitCells(row);
          return cells[targetColIndex] ?? cells[0] ?? '';
        })
        .filter(Boolean)
        .join('\n');

      handleInputChange(extracted);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  const handleExportCsv = () => {
    if (parsedResults.length === 0) return;

    const headers = [
      'Line',
      'Input',
      'Normalized',
      'Status',
      'Entity Type',
      'Listing Status',
      'State / ROC',
      'Incorporation Year',
      'Company Category',
      'NIC Sector',
      'Registration No',
      'Validation Note',
    ];

    const escapeCsv = (val: string | number | undefined) => {
      const str = val === undefined ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = parsedResults.map((r) => [
      r.lineNumber,
      r.rawInput.trim(),
      r.normalized,
      r.isValid ? 'Valid' : 'Invalid',
      r.entityKind,
      r.listingStatus || '',
      r.stateName ? `${r.stateName} (${r.stateCode})` : r.stateCode || '',
      r.incorporationYear || '',
      r.companyType ? `${r.companyType} (${r.companyTypeCode})` : r.companyTypeCode || '',
      r.industryHint || '',
      r.registrationNumber || '',
      r.isValid
        ? r.duplicateOfLine
          ? `Valid (Duplicate of line ${r.duplicateOfLine})`
          : 'Verified format'
        : r.errorReason || 'Invalid format',
    ]);

    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...rows.map((row) => row.map(escapeCsv).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'cin-llpin-validation-report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Custom Registry Validator SVG Mark */}
            <div className="w-9 h-9 rounded-xl bg-violet-50 border border-violet-200 flex items-center justify-center shrink-0 shadow-xs">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://w3.org"
                aria-hidden="true"
              >
                <rect
                  x="4"
                  y="3"
                  width="14"
                  height="18"
                  rx="2.5"
                  fill="#EDE9FE"
                  stroke="#0F172A"
                  strokeWidth="1.8"
                />
                <path
                  d="M7.5 8H14.5M7.5 11.5H12"
                  stroke="#0F172A"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle cx="16.5" cy="16.5" r="4.5" fill="#7C3AED" />
                <path
                  d="M14.7 16.5L15.9 17.7L18.4 15.2"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                CIN &amp; LLPIN Checker
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-violet-50 text-violet-800 border border-violet-200">
                Corporate Registry Validator
              </span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
            <span>MCA 21-Char CIN &amp; 7-Char LLPIN Ready</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Hero / Quick Intro */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Bulk Validate &amp; Decode Company Identifiers
            </h2>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">
              Paste a list of CINs or LLPINs below (one per line) to verify MCA structure, ROC state jurisdiction, incorporation year, listing status, and entity class.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium bg-violet-600 text-white hover:bg-violet-700 transition shadow-xs cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Try Sample Batch
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition cursor-pointer"
            >
              <Upload className="w-4 h-4 text-slate-500" />
              Upload CSV/TXT
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />

            {rawInput.trim().length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Clear
              </button>
            )}
          </div>
        </section>

        {/* Input Card */}
                <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <label
              htmlFor="cin-batch-input"
              className="text-xs sm:text-sm font-semibold text-slate-700"
            >
              Paste CINs (e.g., U72900MH2019PLC318755) or LLPINs (e.g., AAA-1234), one per line
            </label>
            <span className="text-xs font-mono text-slate-500">
              {stats.total} {stats.total === 1 ? 'entry' : 'entries'} detected
            </span>
          </div>

          <textarea
            id="cin-batch-input"
            value={rawInput}
            onChange={(e) => handleInputChange(e.target.value)}
            rows={6}
            spellCheck={false}
            placeholder={`Paste CINs or LLPINs, one per line...\nExample:\nU72900MH2019PLC318755\nL17110MH1973PLC019786\nAAA-1234`}
            className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-4 py-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-600 transition resize-y"
          />
        </section>

        {/* Empty State vs Results Dashboard */}
        {stats.total === 0 ? (
          <section className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 sm:p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-violet-50 border border-violet-200 text-violet-600 flex items-center justify-center mx-auto mb-3">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-slate-900">
              Paste CINs or LLPINs, one per line
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
              Results appear automatically as you paste. Every valid number is decoded into entity type, listing status, ROC state, incorporation year, and category—while invalid entries show the exact reason they failed.
            </p>
            <button
              type="button"
              onClick={handleLoadSample}
              className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-violet-50 text-violet-800 border border-violet-200 hover:bg-violet-100 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Load sample mix (valid, LLPIN, lowercase &amp; invalid cases)
            </button>
          </section>
        ) : (
          <section className="space-y-4">
            {/* Summary Stat Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-medium text-slate-500">Total Checked</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{stats.total}</p>
              </div>
              <div className="bg-[#ECFDF5] rounded-xl border border-[#A7F3D0] p-3.5">
                <p className="text-xs font-semibold text-[#065F46]">Valid</p>
                <p className="mt-1 text-xl font-bold text-[#065F46]">{stats.valid}</p>
              </div>
              <div className="bg-[#FFF1F2] rounded-xl border border-[#FECDD3] p-3.5">
                <p className="text-xs font-semibold text-[#9F1239]">Invalid</p>
                <p className="mt-1 text-xl font-bold text-[#9F1239]">{stats.invalid}</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-medium text-slate-500">Companies (CIN)</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{stats.companies}</p>
              </div>
              <div className="col-span-2 sm:col-span-1 bg-white rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-medium text-slate-500">LLPs (LLPIN)</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{stats.llps}</p>
              </div>
            </div>

            {/* Filter, Search & Export Toolbar */}
            <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 mr-1">
                  <Filter className="w-3.5 h-3.5" />
                  Filter:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('all');
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    filterMode === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  All ({stats.total})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('valid');
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    filterMode === 'valid'
                      ? 'bg-[#065F46] text-white'
                      : 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] hover:bg-emerald-100'
                  }`}
                >
                  Valid ({stats.valid})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('invalid');
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    filterMode === 'invalid'
                      ? 'bg-[#9F1239] text-white'
                      : 'bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3] hover:bg-rose-100'
                  }`}
                >
                  Invalid ({stats.invalid})
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setVisibleLimit(PAGE_SIZE);
                    }}
                    placeholder="Search CIN, state, error..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-violet-600"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            {/* Large List Guardrail Indicator */}
            {filteredResults.length > visibleResults.length && (
              <div className="bg-violet-50 border border-violet-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-violet-900">
                <span>
                  <strong>{filteredResults.length} total</strong> matching entries — showing first{' '}
                  <strong>{visibleResults.length}</strong> for smooth performance.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                    className="px-2.5 py-1 rounded-md bg-violet-600 text-white font-medium hover:bg-violet-700 cursor-pointer"
                  >
                    Show +100 more
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredResults.length)}
                    className="px-2.5 py-1 rounded-md bg-white text-violet-800 border border-violet-300 font-medium hover:bg-violet-100 cursor-pointer"
                  >
                    Show all ({filteredResults.length})
                  </button>
                </div>
              </div>
            )}

            {/* Result Cards Grid */}
            {filteredResults.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                No entries match your current filter or search query.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleResults.map((item) => (
                  <ResultCard
                    key={`${item.lineNumber}-${item.normalized}`}
                    item={item}
                    copied={copiedId === `${item.lineNumber}-${item.normalized}`}
                    onCopy={() =>
                      handleCopy(item.normalized, `${item.lineNumber}-${item.normalized}`)
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </main>
            {/* Honest, Brand-Aligned Footer */}
      <footer className="border-t border-slate-200 bg-white py-5 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>Concept tool built for the FileSure hiring brief</p>
          <p>Validates MCA 21-character CIN &amp; 7-character LLPIN structures</p>
        </div>
      </footer>
    </div>
  );
}

function ResultCard({
  item,
  copied,
  onCopy,
}: {
  item: ParsedIdentifier;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <article
      className={`rounded-2xl border p-4 sm:p-5 transition shadow-2xs ${
        item.isValid
          ? 'bg-white border-emerald-200/90 hover:border-emerald-300'
          : 'bg-white border-rose-200/90 hover:border-rose-300'
      }`}
    >
      {/* Top Row: Status Badge + Line Number + Entity Pill + Copy */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {item.isValid ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Valid
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
              <XCircle className="w-3.5 h-3.5" />
              Invalid
            </span>
          )}

          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
            <Building2 className="w-3 h-3 text-slate-500" />
            {item.entityKind === 'Company'
              ? 'Company (CIN)'
              : item.entityKind === 'LLP'
                ? 'LLP (LLPIN)'
                : 'Unknown Format'}
          </span>

          {item.listingStatus && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${
                item.listingStatus === 'Listed'
                  ? 'bg-violet-50 text-violet-800 border border-violet-200'
                  : 'bg-sky-50 text-sky-800 border border-sky-200'
              }`}
            >
              {item.listingStatus} ({item.listingCode})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-slate-400">Line #{item.lineNumber}</span>
          <button
            type="button"
            onClick={onCopy}
            title="Copy identifier"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Identifier Value + Normalization / Duplicate Hints */}
      <div className="mt-3 flex items-center gap-2 flex-wrap">
        <code className="font-mono text-sm sm:text-base font-bold tracking-wider text-slate-900 break-all">
          {item.normalized}
        </code>
        {item.wasLowercaseOrSpaced && (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
            Normalized to uppercase
          </span>
        )}
        {item.duplicateOfLine !== undefined && (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600">
            Duplicate of line #{item.duplicateOfLine}
          </span>
        )}
      </div>

      {/* Error Banner for Invalid Entries */}
      {!item.isValid && item.errorReason && (
        <div className="mt-3 rounded-xl bg-[#FFF1F2]/80 border border-[#FECDD3] px-3 py-2.5 flex items-start gap-2 text-xs text-[#9F1239]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed font-medium">{item.errorReason}</span>
        </div>
      )}

      {/* Decoded Fields Grid */}
      {item.entityKind === 'LLP' && item.isValid ? (
        <div className="mt-3.5 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-slate-400 font-medium">Entity Structure</p>
            <p className="mt-0.5 font-semibold text-slate-800">Limited Liability Partnership</p>
          </div>
          <div>
            <p className="text-slate-400 font-medium">LLP Sequence No.</p>
            <p className="mt-0.5 font-mono font-semibold text-slate-800">
              {item.registrationNumber}
            </p>
          </div>
        </div>
      ) : null}

      {item.entityKind === 'Company' &&
        item.errorField !== 'Length' &&
        item.errorField !== 'Format' && (
        <div className="mt-3.5 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
          <div className="flex items-start gap-2">
            <MapPin className="w-3.5 h-3.5 text-violet-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-slate-400 font-medium">State / ROC</p>
              <p className="mt-0.5 font-semibold text-slate-800">
                {item.stateName ? `${item.stateName} (${item.stateCode})` : item.stateCode || '—'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Calendar className="w-3.5 h-3.5 text-violet-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-slate-400 font-medium">Incorporation Year</p>
              <p className="mt-0.5 font-semibold text-slate-800">
                {item.incorporationYear ?? '—'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Landmark className="w-3.5 h-3.5 text-violet-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-slate-400 font-medium">Company Category</p>
              <p className="mt-0.5 font-semibold text-slate-800">
                {item.companyType
                  ? `${item.companyType} (${item.companyTypeCode})`
                  : item.companyTypeCode || '—'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Layers className="w-3.5 h-3.5 text-violet-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-slate-400 font-medium">NIC Sector &amp; Reg No.</p>
              <p className="mt-0.5 font-semibold text-slate-800">
                {item.industryHint ? `${item.industryHint}` : '—'}
                {item.registrationNumber ? ` • #${item.registrationNumber}` : ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}




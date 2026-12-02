import React, { useState, useRef } from 'react';
import {
  Upload,
  Download,
  Database,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Trash2,
  FileText,
  Shield,
  Layers,
} from 'lucide-react';
import { Product, ProductWithOffer, ImportResult, AppBackup } from '../../types';
import { parseExcelWorkbook, exportProductsToExcel, createBackupPayload, downloadBackupFile } from '../../utils/excel';
import { importProductsToDb, restoreDatabaseBackup, seedInitialDataIfNeeded, repairMissingProductMediaFromSeed, enrichMissingProductMediaFromStore, db } from '../../db/db';
import { formatINR } from '../../utils/formatters';

interface DataManagementViewProps {
  products: ProductWithOffer[];
  onRefresh: () => void;
}

export const DataManagementView: React.FC<DataManagementViewProps> = ({ products, onRefresh }) => {
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('replace');
  const [isProcessing, setIsProcessing] = useState(false);
  const [parsedData, setParsedData] = useState<{ products: Product[]; result: ImportResult } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  // Handle Excel file selection
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setStatusMessage(null);

    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseExcelWorkbook(buffer);
      setParsedData(parsed);
      setStatusMessage({
        type: 'info',
        text: `Parsed "${file.name}": Found ${parsed.products.length} valid products (${parsed.result.skippedCount} skipped/errors).`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to parse Excel workbook. Please verify column headers.',
      });
      setParsedData(null);
    } finally {
      setIsProcessing(false);
      // Reset input value so same file can be selected again
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Commit imported products to IndexedDB
  const handleConfirmImport = async () => {
    if (!parsedData || parsedData.products.length === 0) return;

    if (importMode === 'replace') {
      const confirmed = window.confirm(
        'Warning: Full Replacement will remove all existing products and old promotional offers, and load only the products from this file (images matching SKU will be preserved). Are you sure you want to proceed?'
      );
      if (!confirmed) return;
    }

    setIsProcessing(true);
    try {
      const importStats = await importProductsToDb(parsedData.products, importMode);
      setStatusMessage({
        type: 'success',
        text: `Successfully imported! Added ${importStats.newCount} new products, updated ${importStats.updatedCount} existing products. Total catalogue: ${importStats.totalCount} products.`,
      });
      setParsedData(null);
      onRefresh();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to save imported products into database.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Export catalogue to Excel
  const handleExportExcel = () => {
    try {
      exportProductsToExcel(products, `Wonderchef_Catalogue_${new Date().toISOString().split('T')[0]}.xlsx`);
      setStatusMessage({
        type: 'success',
        text: 'Exported current catalogue to Excel file successfully.',
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to export to Excel.',
      });
    }
  };

  // Export full JSON backup
  const handleExportBackup = async () => {
    try {
      const offers = await db.offers.toArray();
      const backup = createBackupPayload(products, offers);
      downloadBackupFile(backup);
      setStatusMessage({
        type: 'success',
        text: `Backup created with ${products.length} products and ${offers.length} offers.`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to create backup.',
      });
    }
  };

  // Handle backup JSON file restore
  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const confirmed = window.confirm(
      'Restoring from a backup will replace your current products and offers with the backup data. Do you wish to continue?'
    );
    if (!confirmed) {
      if (backupInputRef.current) backupInputRef.current.value = '';
      return;
    }

    setIsProcessing(true);
    try {
      const text = await file.text();
      const json: AppBackup = JSON.parse(text);
      const res = await restoreDatabaseBackup(json);
      setStatusMessage({
        type: 'success',
        text: `Backup restored! Loaded ${res.productsCount} products and ${res.offersCount} promotional offers.`,
      });
      onRefresh();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Invalid backup file or restore failed.',
      });
    } finally {
      setIsProcessing(false);
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  // Restore missing SKU images from local seed/combos and live Wonderchef store
  const handleReloadSeed = async () => {
    setIsProcessing(true);
    try {
      await seedInitialDataIfNeeded();
      const localCount = await repairMissingProductMediaFromSeed();
      const liveCount = await enrichMissingProductMediaFromStore(true);
      const totalRestored = localCount + liveCount;
      setStatusMessage({
        type: 'success',
        text: totalRestored > 0
          ? `Restored images and store links for ${totalRestored} products (${localCount} catalog/combo, ${liveCount} Wonderchef store)!`
          : 'All matching products already have their images and store links.',
      });
      onRefresh();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to restore product images.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-5 max-w-lg mx-auto px-4 pb-24 pt-2 animate-fade-in">
      {/* Title Card */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 leading-tight">
              Data Management
            </h2>
            <p className="text-xs text-slate-500">
              Offline IndexedDB • {products.length} Products Stored
            </p>
          </div>
        </div>
      </div>

      {/* Status Alert */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-start space-x-2.5 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : statusMessage.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-blue-50 border-blue-200 text-blue-900'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
          )}
          <div className="flex-1 font-medium">{statusMessage.text}</div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. Import New Excel Workbook */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-sm text-slate-900">Import Excel Workbook</h3>
          </div>
          <span className="text-[11px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md font-bold">
            .xlsx / .xls
          </span>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          Import new or updated pricing sheets from Wonderchef (supports Book1.xlsx format with SKU, Product, Category, MOP, MRP, etc.).
        </p>

        {/* Hidden file input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".xlsx, .xls"
          className="hidden"
        />

        {/* Choose File Button */}
        {!parsedData && (
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
            className="w-full py-3.5 border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-800 rounded-2xl text-xs font-bold flex items-center justify-center space-x-2 transition active:scale-98"
          >
            <Upload className="w-4 h-4" />
            <span>Select Excel File to Import</span>
          </button>
        )}

        {/* Import Preview Drawer / Box */}
        {parsedData && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                Import Preview
              </span>
              <button
                onClick={() => setParsedData(null)}
                className="text-xs text-slate-500 hover:text-rose-600"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-slate-400 block text-[10px]">Valid Products</span>
                <span className="text-base font-bold text-slate-900">
                  {parsedData.products.length}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-slate-400 block text-[10px]">Duplicates in File</span>
                <span className="text-base font-bold text-slate-900">
                  {parsedData.result.duplicateSkusInFile.length}
                </span>
              </div>
            </div>

            {/* Import Mode Radio Options */}
            <div className="pt-2 space-y-2">
              <span className="text-xs font-bold text-slate-700 block">
                Choose Import Action:
              </span>

              <label className="flex items-start space-x-2.5 p-2.5 rounded-xl border bg-white cursor-pointer hover:border-slate-300">
                <input
                  type="radio"
                  name="importMode"
                  value="replace"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="mt-0.5 text-rose-600 focus:ring-rose-500"
                />
                <div className="text-xs">
                  <span className="font-bold text-rose-700 block">
                    Full Replacement (Recommended for Monthly Excel)
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    Clears all existing products & old promotional offers and loads only the products from this file (keeps images matched by SKU & auto-matches combos).
                  </span>
                </div>
              </label>

              <label className="flex items-start space-x-2.5 p-2.5 rounded-xl border bg-white cursor-pointer hover:border-slate-300">
                <input
                  type="radio"
                  name="importMode"
                  value="merge"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="mt-0.5 text-rose-600 focus:ring-rose-500"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-900 block">
                    Update & Merge
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    Updates existing products matching SKU, adds newly discovered products, and keeps previous products & images intact.
                  </span>
                </div>
              </label>
            </div>

            {/* Sample items preview */}
            <div className="pt-1">
              <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                Sample preview (First 3 items):
              </span>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {parsedData.products.slice(0, 3).map(p => (
                  <div key={p.sku} className="bg-white p-2 rounded-lg border text-[11px] flex justify-between">
                    <span className="truncate max-w-[200px] font-medium">{p.name}</span>
                    <span className="font-mono text-slate-500 font-bold">{formatINR(p.mrp)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Commit Import Button */}
            <button
              onClick={handleConfirmImport}
              disabled={isProcessing}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md active:scale-98 transition flex items-center justify-center space-x-1.5"
            >
              {isProcessing ? (
                <span>Importing...</span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Commit {importMode === 'merge' ? 'Merge & Update' : 'Full Replacement'}
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* 2. Export & Backup Section */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-3">
        <h3 className="font-bold text-sm text-slate-900">Export & Backup</h3>
        <p className="text-xs text-slate-500">
          Save your current catalogue and all customized offers safely.
        </p>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            onClick={handleExportExcel}
            className="p-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex flex-col items-center text-center text-xs font-bold text-slate-800 transition active:scale-95"
          >
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 mb-1.5" />
            <span>Export to Excel</span>
            <span className="text-[10px] text-slate-400 font-normal">.xlsx file</span>
          </button>

          <button
            onClick={handleExportBackup}
            className="p-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex flex-col items-center text-center text-xs font-bold text-slate-800 transition active:scale-95"
          >
            <Download className="w-5 h-5 text-blue-600 mb-1.5" />
            <span>Full Backup</span>
            <span className="text-[10px] text-slate-400 font-normal">JSON with Offers</span>
          </button>
        </div>

        {/* Restore from JSON Backup */}
        <input
          type="file"
          ref={backupInputRef}
          onChange={handleRestoreFile}
          accept=".json"
          className="hidden"
        />
        <button
          onClick={() => backupInputRef.current?.click()}
          className="w-full py-2.5 mt-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center space-x-1.5 transition"
        >
          <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
          <span>Restore from JSON Backup File</span>
        </button>
      </div>

      {/* 3. Restore / Repair SKU Images */}
      <div className="bg-slate-50 rounded-3xl p-4 border border-slate-200/60 flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-slate-700 block">Product Images Repair</span>
          <span className="text-[11px] text-slate-400">Restore matching SKU images without changing prices</span>
        </div>
        <button
          onClick={handleReloadSeed}
          className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 active:scale-95 transition"
        >
          Restore Images
        </button>
      </div>
    </div>
  );
};

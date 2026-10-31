import React, { useState, useEffect } from 'react';
import {
  CloudDownload,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Download,
  RefreshCw,
  Clock,
  ShieldCheck,
  Database,
  ArrowRight,
} from 'lucide-react';
import { ProductWithOffer } from '../../types';
import { parseExcelWorkbook } from '../../utils/excel';
import { importProductsToDb } from '../../db/db';

interface WonderchefSyncCardProps {
  onCatalogueUpdated: () => void;
}

interface StageItem {
  id: number;
  label: string;
}

const STAGES: StageItem[] = [
  { id: 1, label: 'Connecting to Wonderchef...' },
  { id: 2, label: 'Logging in...' },
  { id: 3, label: 'Opening Inventory Manager...' },
  { id: 4, label: 'Loading 500 records...' },
  { id: 5, label: 'Downloading Excel...' },
  { id: 6, label: 'Validating Excel...' },
  { id: 7, label: 'Inventory sync completed.' },
];

export const WonderchefSyncCard: React.FC<WonderchefSyncCardProps> = ({ onCatalogueUpdated }) => {
  const [status, setStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [currentStage, setCurrentStage] = useState<number>(1);
  const [stageMessage, setStageMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [failedStage, setFailedStage] = useState<number>(1);
  const [syncResult, setSyncResult] = useState<{
    filename: string;
    fileSize: number;
    recordCount: number;
    timestamp: string;
    downloadUrl: string;
    records?: any[];
  } | null>(null);

  const [latestInfo, setLatestInfo] = useState<{
    filename: string;
    size: number;
    createdAt: string;
  } | null>(null);

  const [isApplyingToDb, setIsApplyingToDb] = useState(false);
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null);

  // Check for existing downloaded inventory file on server
  useEffect(() => {
    fetchLatestInfo();
  }, []);

  const fetchLatestInfo = async () => {
    try {
      const res = await fetch('/api/latest-inventory');
      if (res.ok) {
        const data = await res.json();
        if (data.available && data.latest) {
          setLatestInfo(data.latest);
        }
      }
    } catch {
      // Backend may not be running yet
    }
  };

  const handleStartSync = () => {
    setStatus('syncing');
    setCurrentStage(1);
    setStageMessage('Connecting to Wonderchef...');
    setErrorMessage('');
    setSyncResult(null);
    setAppliedMessage(null);

    const eventSource = new EventSource('/api/sync-inventory/stream');

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'progress') {
          setCurrentStage(data.stageId);
          setStageMessage(data.message);
        } else if (data.type === 'complete') {
          setCurrentStage(7);
          setStageMessage('Inventory sync completed.');
          setStatus('success');
          setSyncResult(data.result);
          eventSource.close();
          fetchLatestInfo();
        } else if (data.type === 'error') {
          setFailedStage(data.stageId || currentStage);
          setErrorMessage(data.message || 'Synchronization failed.');
          setStatus('error');
          eventSource.close();
        }
      } catch (e) {
        console.error('Error parsing SSE event:', e);
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
      if (status !== 'success') {
        setStatus('error');
        setFailedStage(currentStage);
        setErrorMessage(
          'Cannot connect to local sync service. Please ensure the backend server is running ("npm start").'
        );
      }
    };
  };

  // Download the synced file to user's phone or computer
  const handleDownloadFile = () => {
    if (!syncResult?.filename && !latestInfo?.filename) return;
    const filename = syncResult?.filename || latestInfo?.filename;
    window.location.href = `/api/download/${filename}`;
  };

  // Update in-app offline IndexedDB catalogue directly from the downloaded file
  const handleApplyToCatalogue = async () => {
    const filename = syncResult?.filename || latestInfo?.filename;
    if (!filename) return;

    setIsApplyingToDb(true);
    setAppliedMessage(null);

    try {
      const res = await fetch(`/api/download/${filename}`);
      if (!res.ok) throw new Error('Failed to retrieve file from server');
      const buffer = await res.arrayBuffer();
      const parsed = parseExcelWorkbook(buffer);

      if (parsed.products.length === 0) {
        throw new Error('No valid products found in downloaded file');
      }

      const stats = await importProductsToDb(parsed.products, 'merge');
      setAppliedMessage(
        `Catalogue updated! Added ${stats.newCount} new, updated ${stats.updatedCount} existing (${stats.totalCount} total products).`
      );
      onCatalogueUpdated();
    } catch (err: any) {
      setAppliedMessage(`Update error: ${err.message || 'Failed to update catalogue'}`);
    } finally {
      setIsApplyingToDb(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-rose-900 via-rose-800 to-rose-950 text-white rounded-3xl p-5 shadow-xl border border-rose-700/60 relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-0 right-0 w-48 h-48 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />

      {/* Card Header */}
      <div className="flex items-start justify-between gap-3 mb-4 relative z-10">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-inner flex-shrink-0">
            <CloudDownload className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <h3 className="text-base font-extrabold tracking-tight text-white flex items-center gap-1.5">
              <span>One-Click Portal Sync</span>
              <span className="text-[10px] bg-amber-400 text-rose-950 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">
                Live
              </span>
            </h3>
            <p className="text-xs text-rose-200">
              Automatic login & 500-record inventory download
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Area based on State */}
      <div className="relative z-10 space-y-4">
        {/* State 1: IDLE */}
        {status === 'idle' && (
          <div className="space-y-3.5">
            <p className="text-xs text-rose-100/90 leading-relaxed bg-black/20 p-3 rounded-2xl border border-white/10">
              Automatically logs into the Wonderchef Distributor Portal with your distributor code (<strong className="text-amber-300 font-mono">F00530</strong>), loads 500 inventory items, and downloads the official <span className="font-mono text-amber-200">ProductMaster.xls</span> without manual interaction.
            </p>

            {/* Sync Button */}
            <button
              onClick={handleStartSync}
              className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 text-rose-950 font-black text-sm tracking-wide shadow-lg shadow-amber-950/40 hover:from-amber-300 hover:to-amber-200 active:scale-98 transition flex items-center justify-center space-x-2"
            >
              <RefreshCw className="w-5 h-5 text-rose-900" />
              <span>Sync Wonderchef Inventory</span>
            </button>

            {/* Previously downloaded file shortcut */}
            {latestInfo && (
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-rose-200">
                <div className="flex items-center space-x-1.5 truncate mr-2">
                  <Clock className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
                  <span className="truncate">
                    Latest file: <span className="font-mono text-white text-[11px]">{latestInfo.filename}</span>
                  </span>
                </div>
                <button
                  onClick={handleDownloadFile}
                  className="text-xs font-bold text-amber-300 hover:text-white underline flex-shrink-0"
                >
                  Download
                </button>
              </div>
            )}
          </div>
        )}

        {/* State 2: SYNCING (Live Progress Stepper) */}
        {status === 'syncing' && (
          <div className="bg-black/30 backdrop-blur-md rounded-2xl p-4 border border-white/10 space-y-4">
            <div className="flex items-center space-x-3">
              <Loader2 className="w-5 h-5 animate-spin text-amber-300 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs font-bold text-amber-300">
                  Stage {currentStage} of 7
                </p>
                <p className="text-sm font-semibold text-white leading-tight">
                  {stageMessage || STAGES[currentStage - 1]?.label}
                </p>
              </div>
            </div>

            {/* 7 Progress Stages Stepper */}
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              {STAGES.map((s) => {
                const isDone = s.id < currentStage;
                const isCurrent = s.id === currentStage;
                return (
                  <div
                    key={s.id}
                    className={`flex items-center space-x-2.5 text-xs py-1 px-2 rounded-lg transition ${
                      isCurrent
                        ? 'bg-white/15 text-white font-bold'
                        : isDone
                        ? 'text-rose-200/80'
                        : 'text-rose-300/40'
                    }`}
                  >
                    <div className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold">
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : isCurrent ? (
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-white/20" />
                      )}
                    </div>
                    <span>{s.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* State 3: SUCCESS */}
        {status === 'success' && syncResult && (
          <div className="bg-black/30 backdrop-blur-md rounded-2xl p-4 border border-emerald-400/30 space-y-4 animate-fade-in">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  Inventory Synchronized Successfully
                </h4>
                <p className="text-xs text-emerald-300 font-medium">
                  {syncResult.recordCount} Products Verified & Ready
                </p>
              </div>
            </div>

            {/* File Details Grid */}
            <div className="bg-black/20 rounded-xl p-3 border border-white/10 text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-rose-300">File:</span>
                <span className="text-white truncate max-w-[220px]" title={syncResult.filename}>
                  {syncResult.filename}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-rose-300">Size:</span>
                <span className="text-white">{(syncResult.fileSize / 1024).toFixed(1)} KB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-rose-300">Time:</span>
                <span className="text-white">
                  {new Date(syncResult.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {/* Prominent Download Button */}
              <button
                onClick={handleDownloadFile}
                className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-md active:scale-95 transition flex items-center justify-center space-x-1.5"
              >
                <Download className="w-4 h-4 text-slate-950" />
                <span>Download Excel File</span>
              </button>

              {/* Direct In-App Catalogue Update */}
              <button
                onClick={handleApplyToCatalogue}
                disabled={isApplyingToDb}
                className="w-full py-3 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs active:scale-95 transition flex items-center justify-center space-x-1.5 disabled:opacity-50"
              >
                {isApplyingToDb ? (
                  <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                ) : (
                  <Database className="w-4 h-4 text-amber-300" />
                )}
                <span>Update App Catalogue</span>
              </button>
            </div>

            {appliedMessage && (
              <div className="bg-emerald-950/80 border border-emerald-500/40 p-2.5 rounded-xl text-xs text-emerald-200">
                {appliedMessage}
              </div>
            )}

            {/* Sync Again option */}
            <div className="text-center pt-1">
              <button
                onClick={() => setStatus('idle')}
                className="text-xs text-rose-200 hover:text-white underline font-semibold"
              >
                Sync Again
              </button>
            </div>
          </div>
        )}

        {/* State 4: ERROR */}
        {status === 'error' && (
          <div className="bg-rose-950/80 backdrop-blur-md rounded-2xl p-4 border border-rose-500/50 space-y-3 animate-fade-in">
            <div className="flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-rose-300 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-white">
                  Sync Failed at Stage {failedStage} ({STAGES[failedStage - 1]?.label})
                </h4>
                <p className="text-xs text-rose-200 mt-1 leading-relaxed">
                  {errorMessage || 'Unable to complete portal automation. Please retry.'}
                </p>
              </div>
            </div>

            {/* Retry Button */}
            <button
              onClick={handleStartSync}
              className="w-full py-3 px-4 rounded-xl bg-white text-rose-950 font-black text-xs shadow-md hover:bg-rose-50 active:scale-98 transition flex items-center justify-center space-x-1.5"
            >
              <RefreshCw className="w-4 h-4 text-rose-900" />
              <span>Retry Sync</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

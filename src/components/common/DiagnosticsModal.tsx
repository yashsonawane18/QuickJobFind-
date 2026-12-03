import React, { useState, useEffect } from 'react';
import {
  WifiOff,
  Wifi,
  Activity,
  Trash2,
  Copy,
  Check,
  X,
  Server,
  Database,
} from 'lucide-react';
import { errorLogger, ErrorLogEntry } from '../../lib/errors/errorLogger';
import { checkJobEngineHealth, getJobEngineCandidates } from '../../lib/quickjobDiscoveryApi';
import { toast } from 'sonner';

interface DiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DiagnosticsModal: React.FC<DiagnosticsModalProps> = ({ isOpen, onClose }) => {
  const [logs, setLogs] = useState<ErrorLogEntry[]>([]);
  const [engineStatus, setEngineStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [activeUrl, setActiveUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLogs(errorLogger.getAll());

    const checkEngine = async () => {
      setEngineStatus('checking');
      try {
        const res = await checkJobEngineHealth();
        if (res.online) {
          setEngineStatus('online');
          setActiveUrl(res.activeUrl);
        } else {
          setEngineStatus('offline');
        }
      } catch {
        setEngineStatus('offline');
      }
    };
    checkEngine();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopyReport = () => {
    const report = {
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      online: navigator.onLine,
      engineStatus,
      activeUrl,
      candidates: getJobEngineCandidates(),
      logs: logs.slice(0, 20),
    };
    try {
      navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      setCopied(true);
      toast.success('Diagnostic report copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy report to clipboard');
    }
  };

  const handleClearLogs = () => {
    errorLogger.clear();
    setLogs([]);
    toast.info('Diagnostic logs cleared');
  };

  const candidates = getJobEngineCandidates();

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-[#141414] border border-[#262626] rounded-2xl shadow-[0_0_40px_rgba(139,92,246,0.2)] overflow-hidden flex flex-col max-h-[85vh] text-zinc-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#262626] flex items-center justify-between bg-[#0A0A0A]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex items-center justify-center text-[#A78BFA]">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">QuickJob System &amp; Error Diagnostics</h3>
              <p className="text-[11px] text-zinc-400">Telemetry and service connectivity inspection</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg hover:bg-[#262626] text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[#0A0A0A] border border-[#262626] flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex items-center justify-center text-[#A78BFA]">
                <Wifi className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-[10px] text-zinc-400 uppercase font-semibold">Network</p>
                <p className="font-bold text-white">{navigator.onLine ? 'Connected' : 'Offline'}</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0A0A0A] border border-[#262626] flex items-center gap-3">
              <div
                className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
                  engineStatus === 'online'
                    ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/35 text-[#C4B5FD]'
                    : engineStatus === 'checking'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                }`}
              >
                <Server className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-[10px] text-zinc-400 uppercase font-semibold">Engine Port 5055</p>
                <p className="font-bold text-white capitalize">{engineStatus}</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0A0A0A] border border-[#262626] flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex items-center justify-center text-[#A78BFA]">
                <Database className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-[10px] text-zinc-400 uppercase font-semibold">Local Storage</p>
                <p className="font-bold text-white">Safe / Quota Guard Active</p>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400 font-medium">Active Engine Endpoint:</span>
              <span className="font-mono text-[#C4B5FD]">{activeUrl || 'Local fallback / Same-origin'}</span>
            </div>
            <div className="text-[10px] text-zinc-300">
              Candidate probes: {candidates.join(' • ') || 'None configured'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-zinc-200">Recent Session Logs ({logs.length})</span>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearLogs}
                  className="text-[11px] text-zinc-400 hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="max-h-56 overflow-y-auto space-y-2 pr-1 font-mono text-[11px]">
              {logs.length === 0 ? (
                <div className="p-6 text-center text-zinc-400 bg-[#0A0A0A] rounded-xl border border-[#262626] font-sans">
                  No errors or warnings recorded in this session. All systems operating normally.
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.id}
                    className={`p-2.5 rounded-lg border text-left ${
                      log.severity === 'error' || log.severity === 'fatal'
                        ? 'bg-rose-950/20 border-rose-500/25 text-rose-200'
                        : log.severity === 'warning'
                        ? 'bg-amber-950/20 border-amber-500/25 text-amber-200'
                        : 'bg-[#0A0A0A] border-[#262626] text-zinc-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400 mb-1 font-sans">
                      <span className="font-semibold uppercase tracking-wider">[{log.severity}] {log.source}</span>
                      <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <p className="font-medium break-words">{log.message}</p>
                    {log.metadata && (
                      <pre className="mt-1 text-[10px] text-zinc-400 overflow-x-auto">
                        {JSON.stringify(log.metadata)}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#262626] bg-[#0A0A0A] flex items-center justify-between">
          <button
            type="button"
            onClick={handleCopyReport}
            className="px-3 py-1.5 rounded-lg bg-[#18181B] hover:bg-[#27272A] text-zinc-200 border border-[#27272A] flex items-center gap-1.5 transition-colors cursor-pointer text-xs font-semibold"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#A78BFA]" /> : <Copy className="w-3.5 h-3.5 text-[#A78BFA]" />}
            <span>{copied ? 'Report Copied!' : 'Copy Debug Report'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-quickjob-primary px-4 py-1.5 rounded-lg text-white font-bold transition-all cursor-pointer text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default DiagnosticsModal;

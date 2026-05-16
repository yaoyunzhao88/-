import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Bluetooth, BluetoothOff, Play, Square, RefreshCcw, Download, Crosshair, AlertTriangle, Maximize, Minimize } from 'lucide-react';
import { useBluetooth } from './hooks/useBluetooth';
import { LiveChart, DataPoint } from './components/LiveChart';
import { MetricCard } from './components/MetricCard';

const MAX_HISTORY_POINTS = 150; // Keeps about 5 seconds at 30Hz

export default function App() {
  // Mode States
  const [isRecording, setIsRecording] = useState(false);
  const [dataHistory, setDataHistory] = useState<DataPoint[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  // Measurement States
  const [maxVal, setMaxVal] = useState<number>(-9999);
  const [minVal, setMinVal] = useState<number>(9999);
  const [isZeroed, setIsZeroed] = useState(false);
  const [zeroRef, setZeroRef] = useState<number>(0);

  // We need refs to access the latest state in the callback without causing frequent re-renders
  const stateRefs = React.useRef({ isRecording, isZeroed, zeroRef });
  React.useEffect(() => {
    stateRefs.current = { isRecording, isZeroed, zeroRef };
  }, [isRecording, isZeroed, zeroRef]);

  const handleData = useCallback((val: number, timestamp: number) => {
    const { isRecording, isZeroed, zeroRef } = stateRefs.current;
    
    // Calculate display value
    const displayVal = isZeroed ? Number((val - zeroRef).toFixed(3)) : Number(val.toFixed(3));
    
    // Update chart history
    setDataHistory(prev => {
      const nextIndex = prev.length > 0 ? prev[prev.length - 1].index + 1 : 0;
      const next = [...prev, { index: nextIndex, time: timestamp, value: displayVal }];
      if (next.length > MAX_HISTORY_POINTS) {
        return next.slice(next.length - MAX_HISTORY_POINTS);
      }
      return next;
    });

    // Update max/min
    if (isRecording) {
      setMaxVal(prev => displayVal > prev ? displayVal : prev);
      setMinVal(prev => displayVal < prev ? displayVal : prev);
    }
  }, []);

  const { isConnected, currentValue: rawValue, lastUpdate, error, connect, disconnect } = useBluetooth(handleData);

  // Set up fullscreen listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // --- Core Data Processing ---
  const displayValue = useMemo(() => {
    if (rawValue === null) return null;
    return isZeroed ? rawValue - zeroRef : rawValue;
  }, [rawValue, isZeroed, zeroRef]);

  // --- Action Handlers ---
  const handleToggleRecord = () => {
    if (!isRecording) {
      setMaxVal(-9999);
      setMinVal(9999);
      setDataHistory([]); 
      setIsRecording(true);
    } else {
      setIsRecording(false);
    }
  };

  const handleToggleZero = () => {
    if (!isZeroed) {
      if (rawValue !== null) {
        setZeroRef(rawValue);
        setIsZeroed(true);
      }
    } else {
      setIsZeroed(false);
      setZeroRef(0);
    }
  };

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.error("Error attempting to enable fullscreen:", err);
      });
    } else {
      document.exitFullscreen();
    }
  }, []);

  const handleExportCSV = useCallback(() => {
    if (dataHistory.length === 0) return;
    
    const header = "Time(Local),Timestamp_ms,Value_mm\n";
    const rows = dataHistory.map(p => {
      const d = new Date(p.time);
      const hours = d.getHours().toString().padStart(2, '0');
      const minutes = d.getMinutes().toString().padStart(2, '0');
      const seconds = d.getSeconds().toString().padStart(2, '0');
      const ms = d.getMilliseconds().toString().padStart(3, '0');
      const timeStr = `${hours}:${minutes}:${seconds}.${ms}`;
      return `${timeStr},${p.time},${p.value.toFixed(3)}`;
    }).join("\n");

    const csvContent = "data:text/csv;charset=utf-8," + header + rows;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
    link.setAttribute("download", `laser_scan_${dateStr}.csv`);
    document.body.appendChild(link);
    
    link.click();
    document.body.removeChild(link);
  }, [dataHistory]);

  const handleResetRecord = () => {
    setIsRecording(false);
    setMaxVal(-9999);
    setMinVal(9999);
    setDataHistory([]);
  };

  // --- Derived Metrics ---
  const tolerance = (maxVal !== -9999 && minVal !== 9999) ? (maxVal - minVal) : null;
  const isRecordingDataReady = maxVal !== -9999 && minVal !== 9999;

  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-900 text-slate-100 font-sans selection:bg-emerald-500/30 flex flex-col [@supports(height:100dvh)]:h-[100dvh]">
      
      {/* App Header (Hide in landscape to save space, but show initially) */}
      {!isFullscreen && (
        <header className="bg-slate-950 border-b border-slate-800 shrink-0 landscape:hidden">
          <div className="max-w-[2000px] mx-auto px-4 h-14 md:h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                <Crosshair size={20} />
              </div>
              <h1 className="font-bold text-base md:text-xl tracking-wide hidden sm:block shadow-sm">LASER MEASURE SYSTEM</h1>
              <h1 className="font-bold text-base tracking-wide sm:hidden shadow-sm">LASER SYSTEM</h1>
            </div>
            
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                onClick={handleToggleFullscreen}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title="全屏 (Fullscreen)"
              >
                {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content - Auto Layout for Landscape & Portrait */}
      <main className="flex-1 max-w-[2000px] w-full mx-auto p-2 sm:p-4 flex flex-col landscape:flex-row gap-2 sm:gap-4 h-full overflow-hidden min-h-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        
        {/* Left Column (Landscape) / Top Block (Portrait) */}
        <div className="flex flex-col gap-2 w-full landscape:w-[260px] landscape:min-w-[260px] landscape:max-w-[260px] h-full overflow-y-auto shrink-0 pb-4 landscape:pb-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          
          {/* Header & Connection Block (Always visible in Landscape, or when Fullscreen) */}
          <div className="flex flex-col gap-2 shrink-0">
            <div className="flex justify-between items-center bg-slate-800 p-2 border border-slate-700 rounded-lg shadow-sm">
              <div className="flex items-center gap-1.5 text-emerald-400 font-bold px-1 text-xs uppercase tracking-widest hidden landscape:flex">
                <Crosshair size={14} /> <span>LASER SYS</span>
              </div>
              <div className="flex gap-1.5 w-full landscape:w-auto justify-end">
                <button onClick={isConnected ? disconnect : connect} className={`flex-1 landscape:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded text-xs border font-medium transition-colors ${isConnected ? 'bg-slate-700 border-slate-600 text-emerald-400' : 'bg-blue-600 border-blue-500 text-white shadow shadow-blue-500/20'}`}>
                  {isConnected ? <Bluetooth size={14} /> : <BluetoothOff size={14} />}
                  <span>{isConnected ? '已连接' : '连接'}</span>
                </button>
                <button onClick={handleToggleFullscreen} className="px-2.5 py-1.5 rounded border bg-slate-700 border-slate-600 text-slate-200 hidden landscape:flex items-center justify-center">
                  {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-400 px-2.5 py-1.5 rounded-lg flex items-start gap-1.5 shadow-sm">
                <AlertTriangle className="shrink-0 mt-0.5" size={12} />
                <p className="text-[10px] md:text-xs font-semibold">{error}</p>
              </div>
            )}
          </div>

          {/* Main Huge Reading */}
          <div className="shrink-0">
            <MetricCard 
              title="当前测量值 (REAL-TIME)" 
              value={displayValue} 
              featured 
              color={isRecording ? 'amber' : 'emerald'} 
            />
          </div>

          {/* Action Pad */}
          <div className="flex gap-2 shrink-0">
            <button 
              onClick={handleToggleZero}
              disabled={!isConnected || rawValue === null}
              className={`flex-1 flex flex-col items-center justify-center gap-1 py-1.5 sm:py-2 rounded shadow-sm font-semibold transition-colors border text-xs sm:text-sm ${
                isZeroed 
                  ? 'bg-amber-500/20 text-amber-500 border-amber-500/50' 
                  : 'bg-slate-800 border-slate-600 text-slate-300 disabled:opacity-50'
              }`}
            >
              <Crosshair size={16} />
              <span>{isZeroed ? '基准开(REL)' : '归零(ZERO)'}</span>
            </button>

            <button 
              onClick={handleToggleRecord}
              disabled={!isConnected}
              className={`flex-1 flex flex-col items-center justify-center gap-1 py-1.5 sm:py-2 rounded shadow-sm font-semibold transition-colors border text-xs sm:text-sm ${
                isRecording 
                  ? 'bg-red-500/20 text-red-500 border-red-500/50 animate-pulse outline-red-500/30' 
                  : 'bg-slate-800 border-slate-600 text-slate-300 disabled:opacity-50'
              }`}
            >
              {isRecording ? <Square size={16} /> : <Play size={16} />}
              <span>{isRecording ? '停止(STOP)' : '记录(REC)'}</span>
            </button>
          </div>

          {/* Statistical Metrics Row */}
          <div className="grid grid-cols-2 gap-2 shrink-0">
             <div className="col-span-2">
                <MetricCard title="公差区间 Pt" value={isRecordingDataReady ? tolerance : null} color="amber" />
             </div>
             <MetricCard title="最大 MAX" value={isRecordingDataReady ? maxVal : null} color="slate" />
             <MetricCard title="最小 MIN" value={isRecordingDataReady ? minVal : null} color="slate" />
          </div>

          {/* Export & Reset Row */}
          <div className="flex gap-2 shrink-0 mt-auto pt-2">
            <button onClick={handleResetRecord} className="flex-1 flex items-center justify-center gap-1 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded border border-slate-600 text-xs font-bold transition-colors">
              <RefreshCcw size={12} /><span>重置</span>
            </button>
            <button onClick={handleExportCSV} disabled={dataHistory.length === 0} className="flex-1 flex items-center justify-center gap-1 py-2 bg-blue-600 hover:bg-blue-500 border border-blue-500 disabled:border-slate-700 disabled:bg-slate-800/80 disabled:opacity-50 text-white rounded text-xs font-bold transition-colors">
              <Download size={12} /><span>导出 CSV</span>
            </button>
          </div>
        </div>

        {/* Right Column (Landscape) / Bottom Block (Portrait) - Chart Section */}
        <div className="flex-1 bg-slate-800 rounded-lg p-2 border border-slate-700 shadow-xl flex flex-col min-h-[35vh] landscape:min-h-0 relative">
          <div className="flex items-center justify-between mb-1 sm:mb-2 flex-none px-2 pt-1 border-b border-slate-700/50 pb-2">
            <h3 className="text-slate-400 text-xs font-bold tracking-widest flex items-center gap-1">
              <Play size={12} className={isRecording ? 'text-red-400 animate-pulse' : 'text-slate-500'} />
              实时波形 (LIVE PROFILE)
            </h3>
            <div className="flex justify-end gap-1.5 items-center bg-slate-900/50 px-2 py-0.5 rounded-full border border-emerald-500/20 shadow-inner">
               <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] animate-pulse"></span>
               <span className="text-[9px] text-emerald-400/80 font-bold tracking-widest font-mono">STREAMING ({dataHistory.length})</span>
            </div>
          </div>
          
          <div className="w-full relative flex-1">
            <LiveChart 
              data={dataHistory} 
              zeroRef={isZeroed ? 0 : undefined} 
            />
            {dataHistory.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center backdrop-blur-sm bg-slate-900/50 rounded-lg border border-slate-700/50 pointer-events-none">
                <p className="text-slate-400 font-medium text-xs tracking-widest">暂无波形 - 请连接设备</p>
              </div>
            )}
          </div>
        </div>
        
      </main>
    </div>
  );
}


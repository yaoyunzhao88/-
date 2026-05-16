import React from 'react';

interface MetricCardProps {
  title: string;
  value: number | string | null;
  unit?: string;
  decimals?: number;
  featured?: boolean;
  color?: 'emerald' | 'amber' | 'blue' | 'slate';
}

export function MetricCard({ 
  title, 
  value, 
  unit = 'mm', 
  decimals = 3, 
  featured = false,
  color = 'emerald'
}: MetricCardProps) {
  
  const displayValue = value === null || value === undefined 
    ? '---.---' 
    : typeof value === 'number' ? value.toFixed(decimals) : value;

  // Industrial color theme mapping
  const colorMap = {
    emerald: 'text-emerald-400',
    amber: 'text-amber-500',
    blue: 'text-blue-400',
    slate: 'text-slate-300'
  };
  
  const valueColor = colorMap[color] || colorMap.emerald;

  return (
    <div className={`bg-slate-800 rounded-lg p-2.5 flex flex-col justify-between border border-slate-700 shadow-sm flex-1 min-w-0 ${featured ? 'bg-slate-800/80' : ''}`}>
      <h3 className="text-slate-400 text-[11px] sm:text-xs font-bold tracking-wider mb-0.5 truncate uppercase">{title}</h3>
      <div className="flex items-end gap-1 overflow-hidden">
        <span className={`font-mono font-bold truncate leading-none ${featured ? 'text-4xl' : 'text-xl'} ${valueColor}`}>
          {displayValue}
        </span>
        {unit && value !== null && (
          <span className="text-slate-500 text-[10px] sm:text-xs font-semibold mb-0.5 shrink-0">{unit}</span>
        )}
      </div>
    </div>
  );
}

import React, { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';

export interface DataPoint {
  index: number;
  time: number;
  value: number;
}

interface LiveChartProps {
  data: DataPoint[];
  yAxisDomain?: [number | 'auto', number | 'auto'] | ((dataMin: number, dataMax: number) => [number, number]);
  zeroRef?: number | null;
}

export function LiveChart({ data, yAxisDomain, zeroRef }: LiveChartProps) {
  // Safe formatting for the tooltip
  const formatTooltip = (value: number) => {
    if (value === undefined || value === null) return ['-', '距离 (mm)'];
    return [`${value.toFixed(3)} mm`, '距离 (mm)'];
  };

  // Safe domain calculation to prevent NaN issues
  const defaultDomain = useMemo(() => {
    return [
      (dataMin: number) => Number.isFinite(dataMin) ? Math.floor((dataMin - 0.2) * 10) / 10 : 0,
      (dataMax: number) => Number.isFinite(dataMax) ? Math.ceil((dataMax + 0.2) * 10) / 10 : 100
    ] as any;
  }, []);

  return (
    <div className="w-full h-full absolute inset-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
          <XAxis 
            dataKey="index" 
            tick={false} 
            axisLine={{ stroke: '#475569' }}
          />
          <YAxis 
            domain={yAxisDomain || defaultDomain}
            tickFormatter={(val) => Number.isFinite(val) ? val.toFixed(2) : ''}
            tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'monospace' }}
            axisLine={{ stroke: '#475569' }}
            tickLine={{ stroke: '#475569' }}
            width={65}
          />
          <Tooltip
            contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }}
            itemStyle={{ color: '#34d399', fontFamily: 'monospace', fontSize: '16px' }}
            labelFormatter={() => ''} 
            formatter={formatTooltip}
            animationDuration={0}
          />
          
          {zeroRef !== null && zeroRef !== undefined && (
            <ReferenceLine y={0} stroke="#f59e0b" strokeDasharray="3 3" opacity={0.6} />
          )}

          <Line
            type="monotone"
            dataKey="value"
            stroke="#10b981"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 5, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
            isAnimationActive={false} 
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface TrendPoint {
  time: string;
  value: number;
  rawAdc: number;
}

interface TrendChartProps {
  data: TrendPoint[];
  unit: string;
  warningThreshold: number;
  criticalThreshold: number;
  lineColor?: string;
  height?: number;
  yDomain?: [number, number];
}

export const TrendChart: React.FC<TrendChartProps> = ({
  data,
  unit,
  warningThreshold,
  criticalThreshold,
  lineColor = '#22211F',
  height = 240,
  yDomain,
}) => {
  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-line bg-lightgrey text-sm text-ink-muted"
        style={{ height }}
      >
        No historical readings available for the selected range.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#CECBC4" vertical={false} />
          <XAxis
            dataKey="time"
            tick={{ fontSize: 11, fill: '#6C6963' }}
            stroke="#CECBC4"
            minTickGap={24}
          />
          <YAxis
            domain={yDomain ?? ['auto', 'auto']}
            tick={{ fontSize: 11, fill: '#6C6963' }}
            stroke="#CECBC4"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#F8F6F0',
              borderColor: '#CECBC4',
              borderRadius: '10px',
              fontSize: '12px',
              color: '#22211F',
            }}
            labelStyle={{ color: '#4D4B47', fontWeight: 600, marginBottom: 4 }}
            formatter={(val: number, name: string) => {
              if (name === 'value') return [`${val} ${unit}`, 'Simulated Value'];
              return [val, 'Raw ADC'];
            }}
          />
          <ReferenceLine
            y={warningThreshold}
            stroke="#A86408"
            strokeDasharray="5 4"
            label={{
              value: `Warn (${warningThreshold})`,
              position: 'insideTopRight',
              fill: '#A86408',
              fontSize: 10,
            }}
          />
          <ReferenceLine
            y={criticalThreshold}
            stroke="#E45B45"
            strokeDasharray="5 4"
            label={{
              value: `Crit (${criticalThreshold})`,
              position: 'insideTopRight',
              fill: '#E45B45',
              fontSize: 10,
            }}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke={lineColor}
            strokeWidth={2.25}
            dot={false}
            activeDot={{ r: 4, fill: '#E45B45', stroke: '#F8F6F0', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

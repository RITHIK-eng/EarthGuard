import React from 'react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  YAxis,
} from 'recharts';

interface SparklinePoint {
  time: string;
  value: number;
}

interface SparklineProps {
  data: SparklinePoint[];
  strokeColor?: string;
  unit: string;
  height?: number;
}

export const Sparkline: React.FC<SparklineProps> = ({
  data,
  strokeColor = '#22211F',
  unit,
  height = 56,
}) => {
  if (data.length < 2) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-line bg-lightgrey text-xs text-ink-muted"
        style={{ height }}
      >
        Waiting for historical points
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
          <YAxis domain={['auto', 'auto']} hide />
          <Tooltip
            contentStyle={{
              backgroundColor: '#F8F6F0',
              borderColor: '#CECBC4',
              borderRadius: '8px',
              fontSize: '11px',
              color: '#22211F',
              padding: '4px 8px',
            }}
            formatter={(value: number) => [`${value} ${unit}`, 'Sim']}
            labelStyle={{ color: '#6C6963', marginBottom: 2 }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={strokeColor}
            strokeWidth={2}
            fill={strokeColor}
            fillOpacity={0.08}
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

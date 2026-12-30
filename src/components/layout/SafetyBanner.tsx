import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useEarthGuard } from '../../context/EarthGuardContext';

export const SafetyBanner: React.FC = () => {
  const { connectionState, latestSnapshot, transport } = useEarthGuard();

  const statusText =
    connectionState !== 'CONNECTED'
      ? 'DEVICE DISCONNECTED'
      : latestSnapshot
      ? `${transport} — RECEIVING ESP32 DATA`
      : `${transport} — SENSOR DATA UNAVAILABLE`;

  return (
    <div className="border-b border-line bg-pearl px-4 py-2 sm:px-6">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-xs font-medium text-ink">
          <AlertTriangle size={14} className="shrink-0 text-tomato" />
          <span>
            Prototype simulation: Measurement values are simulated and do not establish actual
            electrical safety.
          </span>
        </p>

        <span
          className={`inline-flex w-fit items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
            connectionState !== 'CONNECTED'
              ? 'border border-tomato bg-lightgrey text-ink'
              : 'border border-line bg-lightgrey text-ink'
          }`}
        >
          {statusText}
        </span>
      </div>
    </div>
  );
};

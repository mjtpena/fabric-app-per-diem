import { useMemo } from 'react';
import { useThemeColors } from '@x10/shared/ui';

import { CITY_META, type StampShape } from '../domain/config';
import { formatBase, type DayAllowanceResult, type TripSummary } from '../domain/rules';
import type { PassportLens } from '../domain/today';
import { buildPassportPalette, cityInkFor } from './theme';

export interface PassportSvgProps {
  summaries: TripSummary[];
  selectedTripId: string | null;
  lens: PassportLens;
  focusDayId: string | null;
  label: string;
  onSelectTrip(tripId: string | null): void;
  onPickDay(dayId: string | null): void;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function shortStampDate(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]}`;
}

function deterministicTilt(id: string, index: number): number {
  let h = index * 17;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) & 0xff;
  return ((h % 9) - 4) * 1.1; // -4.4deg to +4.4deg
}

function octagonPath(r: number): string {
  const k = r * 0.414;
  return `M ${-k} ${-r} L ${k} ${-r} L ${r} ${-k} L ${r} ${k} L ${k} ${r} L ${-k} ${r} L ${-r} ${k} L ${-r} ${-k} Z`;
}

function StampOutline({
  shape,
  r,
  stroke,
  dashed,
  strokeWidth = 2,
}: {
  shape: StampShape;
  r: number;
  stroke: string;
  dashed: boolean;
  strokeWidth?: number;
}) {
  const dash = dashed ? '3.5 2.5' : undefined;
  if (shape === 'square') {
    return (
      <rect
        x={-r}
        y={-r}
        width={r * 2}
        height={r * 2}
        rx={6}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={dash}
      />
    );
  }
  if (shape === 'octagon') {
    return (
      <path
        d={octagonPath(r)}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={dash}
      />
    );
  }
  return (
    <circle
      cx={0}
      cy={0}
      r={r}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeDasharray={dash}
    />
  );
}

/**
 * Open passport pages SVG centrepiece with guilloche watermark, stitched spine,
 * city-shaped ink entry stamps (round=Zurich, square=London, octagon=Toronto),
 * clockwise allowance utilization ring, crooked double-impression for over-cap days,
 * and dotted-line stamps awaiting signature for missing lodging receipts.
 */
export function PassportSvg({
  summaries,
  selectedTripId,
  lens,
  focusDayId,
  label,
  onSelectTrip,
  onPickDay,
}: PassportSvgProps) {
  const colors = useThemeColors();
  const palette = useMemo(() => buildPassportPalette(colors), [colors]);

  const activeSummaries = useMemo(
    () => (selectedTripId ? summaries.filter((s) => s.trip.id === selectedTripId) : summaries),
    [summaries, selectedTripId],
  );

  const days = useMemo<DayAllowanceResult[]>(
    () => activeSummaries.flatMap((s) => s.days),
    [activeSummaries],
  );

  // Split days cleanly across Left page (up to 16 stamps: 4x4) and Right page (remaining up to 16 stamps: 4x4)
  const leftDays = days.slice(0, 16);
  const rightDays = days.slice(16, 32);

  // Build guilloche rosette path once
  const rosettePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      const rad = 118 + 18 * Math.sin(a * 12) + 8 * Math.cos(a * 6);
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ') + ' Z';
  }, []);

  const renderStamp = (d: DayAllowanceResult, x: number, y: number, idx: number) => {
    const meta = CITY_META[d.rate.city] ?? { code: d.rate.city.slice(0, 3).toUpperCase(), shape: 'round' as StampShape };
    const isFocused = focusDayId === d.day.id;
    const tilt = deterministicTilt(d.day.id, idx);

    let ink = cityInkFor(d.rate.city, palette);
    let dim = false;

    if (lens === 'receipts') {
      ink = d.missingReceipt ? palette.bad : palette.inkMuted;
      dim = !d.missingReceipt;
    } else if (lens === 'over-under') {
      ink = d.overCap ? palette.bad : d.utilizationRatio >= 0.85 ? palette.warn : palette.accent;
      dim = !d.overCap && d.utilizationRatio < 0.7;
    } else if (lens === 'provided-meals') {
      const providedCount = Number(d.day.breakfast) + Number(d.day.lunch) + Number(d.day.dinner);
      ink = providedCount > 0 ? palette.accent : palette.inkMuted;
      dim = providedCount === 0;
    } else if (lens === 'meals-lodging') {
      ink = d.isLongStay ? palette.warn : cityInkFor(d.rate.city, palette);
    }

    // Utilization opacity: dense stamp when full-use, faint when under-use
    const baseOpacity = dim && !isFocused ? 0.24 : Math.max(0.46, Math.min(0.98, 0.44 + d.utilizationRatio * 0.56));
    const ringR = 30;
    const circumference = 2 * Math.PI * ringR;
    const fillRatio = Math.max(0.08, Math.min(1, d.utilizationRatio));
    const dashOffset = circumference * (1 - fillRatio);
    const arcId = `rim-${d.day.id}`;

    return (
      <g
        key={d.day.id}
        transform={`translate(${x}, ${y}) rotate(${tilt})`}
        opacity={baseOpacity}
        style={{ cursor: 'pointer' }}
        onClick={() => onPickDay(d.day.id)}
        data-testid={`passport-stamp-${d.day.id}`}
        data-overcap={d.overCap ? 'true' : 'false'}
        data-missing-receipt={d.missingReceipt ? 'true' : 'false'}
      >
        {/* Focus halo */}
        {isFocused && (
          <circle cx={0} cy={0} r={46} fill={palette.accent} fillOpacity={0.14} stroke={palette.accent} strokeWidth={1.5} />
        )}

        {/* Second crooked impression for over-cap days */}
        {d.overCap && (
          <g transform="translate(5, -4) rotate(12)" opacity={0.62} data-testid="overcap-double-stamp">
            <StampOutline shape={meta.shape} r={39} stroke={palette.bad} dashed={false} strokeWidth={1.6} />
            <text x={0} y={-25} textAnchor="middle" fontSize={6.5} fontWeight={800} fill={palette.bad} letterSpacing={1}>
              OVER CAP
            </text>
          </g>
        )}

        {/* Main outer stamp border (dotted when receipt missing) */}
        <StampOutline
          shape={meta.shape}
          r={39}
          stroke={d.missingReceipt ? palette.bad : ink}
          dashed={d.missingReceipt}
          strokeWidth={isFocused ? 2.5 : 2}
        />

        {/* Inner clockwise allowance utilization ring */}
        <circle cx={0} cy={0} r={ringR} fill="none" stroke={ink} strokeOpacity={0.2} strokeWidth={3.5} />
        <circle
          cx={0}
          cy={0}
          r={ringR}
          fill="none"
          stroke={d.overCap ? palette.bad : ink}
          strokeWidth={3.5}
          strokeDasharray={`${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(-90)"
        />

        {/* Curved city code around the top rim */}
        <defs>
          <path id={arcId} d="M -26,0 A 26,26 0 1,1 26,0" />
        </defs>
        <text fontSize={7.5} fontWeight={800} fill={ink} letterSpacing={1.4}>
          <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
            {meta.code} · {d.rate.country}
          </textPath>
        </text>

        {/* Date & net meal allowance in the centre */}
        <text x={0} y={-1} textAnchor="middle" fontSize={9.5} fontWeight={800} fontFamily="monospace" fill={ink}>
          {shortStampDate(d.day.day)}
        </text>
        <text x={0} y={11} textAnchor="middle" fontSize={8.5} fontWeight={700} fontFamily="monospace" fill={palette.inkPrimary}>
          {formatBase(d.netMealsBase)}
        </text>

        {/* Bottom status line: missing receipt signature prompt, long-stay 0.75x, or provided meal pips */}
        {d.missingReceipt ? (
          <text x={0} y={22} textAnchor="middle" fontSize={6.5} fontWeight={800} fill={palette.bad} letterSpacing={0.6}>
            SIGN · RCPT
          </text>
        ) : d.isLongStay ? (
          <text x={0} y={22} textAnchor="middle" fontSize={6.5} fontWeight={800} fill={palette.warn}>
            N{d.day.consecutiveNights} · 0.75×
          </text>
        ) : (
          <g transform="translate(0, 20)">
            {[
              { on: d.day.breakfast, lbl: 'B', dx: -11 },
              { on: d.day.lunch, lbl: 'L', dx: 0 },
              { on: d.day.dinner, lbl: 'D', dx: 11 },
            ].map((m) => (
              <text
                key={m.lbl}
                x={m.dx}
                y={2}
                textAnchor="middle"
                fontSize={6.5}
                fontWeight={700}
                fill={m.on ? ink : palette.inkMuted}
                opacity={m.on ? 0.95 : 0.32}
                textDecoration={m.on ? 'line-through' : undefined}
              >
                {m.lbl}
              </text>
            ))}
          </g>
        )}

        <title>
          {`${d.rate.city} (${d.day.day.slice(0, 10)}) · Meal ${formatBase(d.netMealsBase)} · Lodging ${formatBase(d.lodgingClaimedBase)} / cap ${formatBase(d.effectiveLodgingCapBase)}${d.missingReceipt ? ' · MISSING RECEIPT' : ''}${d.overCap ? ' · OVER CAP' : ''}`}
        </title>
      </g>
    );
  };

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center overflow-auto px-3 pb-24 pt-24 md:w-[calc(100%-var(--side-w,0px))] md:px-6"
      data-testid="passport-svg-stage"
    >
      {/* Trip filter pills cleanly above the passport */}
      <div className="mb-2.5 flex flex-wrap items-center justify-center gap-1.5" aria-label="Trip filter">
        <button
          type="button"
          onClick={() => onSelectTrip(null)}
          className={`min-h-8 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md transition ${
            selectedTripId === null
              ? 'border-accent-9 bg-accent-9 text-white shadow-sm'
              : 'border-line bg-[var(--glass)] text-fg hover:border-accent-8'
          }`}
        >
          All trips ({summaries.reduce((s, t) => s + t.days.length, 0)}d)
        </button>
        {summaries.map((s) => {
          const active = selectedTripId === s.trip.id;
          return (
            <button
              key={s.trip.id}
              type="button"
              onClick={() => onSelectTrip(active ? null : s.trip.id)}
              className={`min-h-8 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md transition ${
                active
                  ? 'border-accent-9 bg-accent-9 text-white shadow-sm'
                  : 'border-line bg-[var(--glass)] text-fg hover:border-accent-8'
              }`}
            >
              {s.trip.tripName}
            </button>
          );
        })}
      </div>

      <svg
        viewBox="0 0 980 560"
        role="img"
        aria-label={label}
        className="h-auto max-h-[calc(100%-44px)] w-full max-w-[980px] select-none drop-shadow-xl"
      >
        <defs>
          <linearGradient id="spine-grad" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor={palette.gutterShadow} stopOpacity="0" />
            <stop offset="50%" stopColor={palette.gutterShadow} stopOpacity="1" />
            <stop offset="100%" stopColor={palette.gutterShadow} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Passport leather cover border */}
        <rect x={14} y={10} width={952} height={540} rx={18} fill={palette.cover} stroke={palette.coverTrim} strokeWidth={2} />

        {/* Left cotton paper page */}
        <rect x={28} y={22} width={462} height={516} rx={8} fill={palette.paperLeft} />
        {/* Right cotton paper page */}
        <rect x={490} y={22} width={462} height={516} rx={8} fill={palette.paperRight} />

        {/* Guilloche watermarks on both pages */}
        <g transform="translate(259, 285)" opacity={0.9}>
          <path d={rosettePath} fill="none" stroke={palette.guilloche} strokeWidth={1.2} />
          <circle cx={0} cy={0} r={86} fill="none" stroke={palette.guilloche} strokeWidth={0.9} strokeDasharray="4 4" />
        </g>
        <g transform="translate(721, 285)" opacity={0.9}>
          <path d={rosettePath} fill="none" stroke={palette.guilloche} strokeWidth={1.2} />
          <circle cx={0} cy={0} r={86} fill="none" stroke={palette.guilloche} strokeWidth={0.9} strokeDasharray="4 4" />
        </g>

        {/* Centre spine shadow & stitch marks */}
        <rect x={468} y={22} width={44} height={516} fill="url(#spine-grad)" />
        <line x1={490} y1={24} x2={490} y2={536} stroke={palette.coverTrim} strokeOpacity={0.5} strokeDasharray="6 8" strokeWidth={1.2} />

        {/* Page running headers */}
        <text x={52} y={48} fontSize={10} fontWeight={700} letterSpacing={2.2} fill={palette.inkMuted}>
          TRAVEL ALLOWANCE VISAS · PAGE 14
        </text>
        <text x={928} y={48} textAnchor="end" fontSize={10} fontWeight={700} letterSpacing={2.2} fill={palette.inkMuted}>
          ENTRY STAMPS · PAGE 15
        </text>
        <line x1={52} y1={56} x2={466} y2={56} stroke={palette.guilloche} strokeWidth={1.2} />
        <line x1={514} y1={56} x2={928} y2={56} stroke={palette.guilloche} strokeWidth={1.2} />

        {/* Left page stamps (4x4 grid) */}
        {leftDays.map((d, idx) => {
          const col = idx % 4;
          const row = Math.floor(idx / 4);
          return renderStamp(d, 102 + col * 105, 114 + row * 112, idx);
        })}

        {/* Right page stamps (4x4 grid) */}
        {rightDays.map((d, idx) => {
          const col = idx % 4;
          const row = Math.floor(idx / 4);
          return renderStamp(d, 564 + col * 105, 114 + row * 112, idx + 16);
        })}

        {/* Passport footer microprint */}
        <text x={259} y={524} textAnchor="middle" fontSize={8.5} fontFamily="monospace" fill={palette.inkMuted} letterSpacing={1.4}>
          ROUND = ZRH · SQUARE = LON · OCTAGON = YYZ
        </text>
        <text x={721} y={524} textAnchor="middle" fontSize={8.5} fontFamily="monospace" fill={palette.inkMuted} letterSpacing={1.4}>
          RING = ALLOWANCE USED · DOTTED = RECEIPT MISSING
        </text>
      </svg>
    </div>
  );
}

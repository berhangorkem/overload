import { useEffect, useMemo, useRef, useState } from 'react';
import { dedupeLabels, labelIndices, linearScale, nearestPoint2D, yDomain } from './chartScale';
import styles from './progress.module.css';

export interface ChartPoint {
  x: number; // epoch ms
  y: number;
  label: string; // tooltip text
}

const PAD = { top: 12, right: 14, bottom: 26, left: 44 };

export function LineChart(p: {
  points: ChartPoint[];
  height?: number;
  formatY: (n: number) => string;
  formatX: (ms: number) => string;
  ariaLabel: string;
}): React.JSX.Element {
  const height = p.height ?? 220;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    setWidth(el.clientWidth || 320);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pts = useMemo(() => [...p.points].sort((a, b) => a.x - b.x), [p.points]);

  // Reset the selection when the data set changes.
  useEffect(() => setSelected(null), [pts]);

  const geom = useMemo(() => {
    const innerW = Math.max(10, width - PAD.left - PAD.right);
    const innerH = height - PAD.top - PAD.bottom;
    const dom = yDomain(pts.map((q) => q.y), 4);
    const xs = pts.map((q) => q.x);
    const x0 = xs.length ? xs[0] : 0;
    const x1 = xs.length ? xs[xs.length - 1] : 1;
    // Single point or identical timestamps: center it.
    const sx = linearScale(x0, x1, PAD.left, PAD.left + innerW);
    const sy = linearScale(dom.min, dom.max, PAD.top + innerH, PAD.top);
    const px = pts.map((q) => sx(q.x));
    const py = pts.map((q) => sy(q.y));
    return { dom, sy, px, py, xs };
  }, [pts, width, height]);

  if (pts.length === 0) return <div />;

  const handlePointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const best = nearestPoint2D(geom.px, geom.py, e.clientX - rect.left, e.clientY - rect.top);
    if (best < 0) return;
    setSelected(best);
  };

  const polyline = geom.px.map((x, i) => `${x},${geom.py[i]}`).join(' ');
  const last = pts.length - 1;
  const sel = selected !== null && selected < pts.length ? selected : null;
  const labelIdx = dedupeLabels(
    labelIndices(pts.length, 4),
    pts.map((q) => p.formatX(q.x)),
    geom.px,
    56,
  );
  const tipX = sel !== null ? geom.px[sel] : 0;
  const tipLeft = Math.min(Math.max(tipX, 90), Math.max(90, width - 90));

  return (
    <div ref={wrapRef} className={styles.chartWrap}>
      <svg
        className={styles.chartSvg}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={p.ariaLabel}
        onPointerDown={handlePointer}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons) handlePointer(e);
        }}
      >
        {geom.dom.ticks.map((t) => {
          const y = geom.sy(t);
          return (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} className={styles.grid} />
              <text x={PAD.left - 6} y={y + 4} textAnchor="end" className={styles.axisText}>
                {p.formatY(t)}
              </text>
            </g>
          );
        })}
        {labelIdx.map((i, k) => (
          <text
            key={i}
            x={geom.px[i]}
            y={height - 6}
            textAnchor={k === 0 && labelIdx.length > 1 ? 'start' : k === labelIdx.length - 1 && labelIdx.length > 1 ? 'end' : 'middle'}
            className={styles.axisText}
          >
            {p.formatX(pts[i].x)}
          </text>
        ))}
        {pts.length > 1 && <polyline points={polyline} className={styles.line} />}
        {sel !== null && (
          <line x1={tipX} x2={tipX} y1={PAD.top} y2={height - PAD.bottom} className={styles.guide} />
        )}
        {geom.px.map((x, i) => (
          <circle
            key={i}
            cx={x}
            cy={geom.py[i]}
            r={i === sel ? 6 : 4}
            className={i === last || i === sel ? styles.dotLast : styles.dot}
          />
        ))}
      </svg>
      {sel !== null && (
        <div className={styles.tooltip} style={{ left: tipLeft, top: 0 }} role="status">
          {pts[sel].label}
        </div>
      )}
      <table className={styles.srOnly} aria-label={p.ariaLabel}>
        <tbody>
          {pts.map((q, i) => (
            <tr key={i}>
              <td>{p.formatX(q.x)}</td>
              <td>{p.formatY(q.y)}</td>
              <td>{q.label}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

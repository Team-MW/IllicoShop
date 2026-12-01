'use client';

import { useRef, useState } from 'react';

const W = 300;
const H = 90;

/**
 * Signature tracée au doigt, au stylet ou à la souris. Le tracé est enregistré sous forme de chemin
 * vectoriel (quelques kilo-octets), dans un champ caché du formulaire du contrat.
 */
export function SignaturePad({ name, label, hint, initial = '', className = '' }: { name: string; label: string; hint?: string; initial?: string; className?: string }) {
  const [d, setD] = useState(initial);
  const drawing = useRef(false);
  const svg = useRef<SVGSVGElement>(null);

  const point = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = Math.min(W, Math.max(0, ((e.clientX - r.left) / r.width) * W));
    const y = Math.min(H, Math.max(0, ((e.clientY - r.top) / r.height) * H));
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  };

  return (
    <div className={`relative rounded border border-ink/40 p-2 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold">{label}</p>
        {d && (
          <button type="button" onClick={() => setD('')} className="text-[11px] font-semibold text-red-700 underline print:hidden">
            Effacer
          </button>
        )}
      </div>
      {hint && <p className="text-[10px] leading-tight text-ink/60">{hint}</p>}
      <input type="hidden" name={name} value={d} />
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Zone de signature : ${label}`}
        className="mt-1 block w-full cursor-crosshair touch-none rounded-sm bg-ink/[0.03] print:bg-transparent"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          setD((v) => (v.length > 38000 ? v : `${v}M${point(e)} `));
        }}
        onPointerMove={(e) => {
          if (drawing.current) setD((v) => (v.length > 38000 ? v : `${v}L${point(e)} `));
        }}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
      >
        {!d && (
          <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fontSize="11" fill="#0c1222" opacity="0.35" className="print:hidden">
            Signez ici
          </text>
        )}
        <path d={d} fill="none" stroke="#0c1222" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

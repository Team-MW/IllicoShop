'use client';

import { useEffect, useRef, useState } from 'react';

const W = 300;

/**
 * Signature tracée au doigt, au stylet ou à la souris. Le tracé est enregistré sous forme de chemin
 * vectoriel (quelques kilo-octets), dans un champ caché du formulaire du contrat.
 */
export function SignaturePad({ name, label, hint, initial = '', className = '', locked = false, height = 90, onChange }: { name: string; label: string; hint?: string; initial?: string; className?: string; /** Contrat signé : la signature ne peut plus être modifiée. */ locked?: boolean; /** Hauteur du cadre (unités du dessin) : plus haut sur téléphone. */ height?: number; onChange?: (path: string) => void }) {
  const [d, setD] = useState(initial);
  // Un seul doigt (ou stylet) trace à la fois : une paume posée sur l'écran ne vient pas se mêler au tracé.
  const drawing = useRef<number | null>(null);
  const last = useRef<[number, number]>([0, 0]);
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => onChange?.(d), [d]); // eslint-disable-line react-hooks/exhaustive-deps

  const point = (e: React.PointerEvent): [number, number] => {
    const r = svg.current!.getBoundingClientRect();
    return [Math.min(W, Math.max(0, ((e.clientX - r.left) / r.width) * W)), Math.min(height, Math.max(0, ((e.clientY - r.top) / r.height) * height))];
  };
  const add = (cmd: 'M' | 'L', [x, y]: [number, number]) => {
    last.current = [x, y];
    setD((v) => (v.length > 30000 ? v : `${v}${cmd}${x.toFixed(1)} ${y.toFixed(1)} `));
  };

  return (
    <div className={`relative rounded border border-ink/40 p-2 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold">{label}</p>
        {d && !locked && (
          <button type="button" onClick={() => setD('')} className="text-[11px] font-semibold text-red-700 underline print:hidden">
            Effacer
          </button>
        )}
      </div>
      {hint && <p className="text-[10px] leading-tight text-ink/60">{hint}</p>}
      {!locked && <input type="hidden" name={name} value={d} />}
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${height}`}
        role="img"
        aria-label={`Zone de signature : ${label}`}
        className={`mt-1 block w-full touch-none ${locked ? '' : 'cursor-crosshair'} rounded-sm bg-ink/[0.03] print:bg-transparent`}
        onPointerDown={(e) => {
          if (locked || drawing.current !== null || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = e.pointerId;
          add('M', point(e));
        }}
        onPointerMove={(e) => {
          if (drawing.current !== e.pointerId) return;
          const p = point(e);
          // Un point tous les 1,5 « pixels » du cadre suffit : le tracé reste fidèle et léger.
          if (Math.hypot(p[0] - last.current[0], p[1] - last.current[1]) >= 1.5) add('L', p);
        }}
        onPointerUp={(e) => {
          if (drawing.current === e.pointerId) drawing.current = null;
        }}
        onPointerCancel={(e) => {
          if (drawing.current === e.pointerId) drawing.current = null;
        }}
      >
        {!d && !locked && (
          <text x={W / 2} y={height / 2 + 4} textAnchor="middle" fontSize="11" fill="#0c1222" opacity="0.35" className="print:hidden">
            Signez ici
          </text>
        )}
        <path d={d} fill="none" stroke="#0c1222" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

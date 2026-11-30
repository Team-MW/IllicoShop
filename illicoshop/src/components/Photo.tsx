'use client';

import Image from 'next/image';
import { useState } from 'react';

/** Photo de véhicule avec repli propre si l'image manque ou ne charge pas. */
export function Photo({ src, alt, sizes, priority = false, kind = 'van' }: { src: string | null; alt: string; sizes: string; /** Image visible dès l'arrivée sur la page : chargée en premier. */ priority?: boolean; kind?: 'van' | 'trailer' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-ink to-ink-soft text-white/70" role="img" aria-label={`${alt} — photo à venir`}>
        <svg viewBox="0 0 120 60" className="w-2/5 max-w-40 text-lime" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
          {kind === 'trailer' ? (
            <path d="M8 14h78v28H8zM86 36h26M30 42a8 8 0 1 0 16 0M54 42a8 8 0 1 0 16 0" />
          ) : (
            <path d="M6 10h66v34H6zM72 20h22l16 14v10H72zM22 44a8 8 0 1 0 16 0M84 44a8 8 0 1 0 16 0" />
          )}
        </svg>
        <span className="text-xs font-semibold tracking-widest uppercase">Photo à venir</span>
      </div>
    );
  }
  return <Image src={src} alt={alt} fill sizes={sizes} preload={priority} unoptimized={src.startsWith('http')} onError={() => setFailed(true)} className="object-cover" />;
}

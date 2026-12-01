const INK = '#0c1222';
const LIME = '#d4f53c';

/** Tracé du fourgon « éclair » sur une grille de 64 : `body` dessine le véhicule, `cut` les évidements. */
export function logoVan(body: string, cut: string): string {
  return (
    `<g transform="translate(32 33.2) scale(1.06) translate(-32 -32)">` +
    `<path fill="${body}" d="M12.5 18H36.5Q38.5 18 38.5 20V24.5H45Q47.2 24.5 48.5 26.2L54 33.4Q55.5 35.4 55.5 37.8V41Q55.5 43.5 53 43.5H11Q8.5 43.5 8.5 41V22Q8.5 18 12.5 18Z"/>` +
    `<path fill="${cut}" d="M41.5 28.2H44.4Q45.4 28.2 46 29L49.6 33.8Q50.2 34.7 49.1 34.7H41.5Q40.7 34.7 40.7 33.9V29Q40.7 28.2 41.5 28.2Z"/>` +
    `<circle cx="20.5" cy="43.5" r="6" fill="${cut}"/><circle cx="20.5" cy="43.5" r="2.9" fill="${body}"/>` +
    `<circle cx="44.5" cy="43.5" r="6" fill="${cut}"/><circle cx="44.5" cy="43.5" r="2.9" fill="${body}"/>` +
    `<path fill="${cut}" transform="translate(15.2 19.6) scale(.72)" d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>` +
    `</g>`
  );
}

/** Logo complet en SVG : carré arrondi (ou plein, pour les icônes « maskable ») et fourgon. */
export function logoSvg(variant: 'lime' | 'ink' = 'ink', radius = 15): string {
  const [bg, fg] = variant === 'lime' ? [LIME, INK] : [INK, LIME];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${bg}"/>${logoVan(fg, bg)}</svg>`;
}

/** Emblème IllicoShop : un fourgon marqué d'un éclair (« illico » = tout de suite). Décoratif : le nom est écrit à côté. */
export function LogoMark({ variant = 'lime', className = 'size-8' }: { variant?: 'lime' | 'ink'; className?: string }) {
  const [bg, fg] = variant === 'lime' ? [LIME, INK] : [INK, LIME];
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill={bg} />
      <g dangerouslySetInnerHTML={{ __html: logoVan(fg, bg) }} />
    </svg>
  );
}

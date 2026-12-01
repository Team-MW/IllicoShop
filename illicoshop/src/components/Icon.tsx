const PATHS = {
  search: 'M21 21l-4.300-4.300M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z',
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  pin: 'M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.800 7 12 7 12ZM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  check: 'm5 12 5 5L20 7',
  x: 'M18 6 6 18M6 6l12 12',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10ZM9 12l2 2 4-4',
  truck: 'M1 5h13v11H1zM14 9h4l4 4v3h-8zM5.500 19.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 19.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 6v6l4 2',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.870M16 3.130a4 4 0 0 1 0 7.750',
  fuel: 'M3 22V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v17M2 22h13M6 7h5v4H6zM14 9h2a2 2 0 0 1 2 2v6a1.500 1.500 0 0 0 3 0V8l-3-3',
  box: 'M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8',
  weight: 'M6 8h12l2 13H4L6 8ZM12 8a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  card: 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM2 10h20M6 15h4',
  lock: 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1ZM8 11V7a4 4 0 0 1 8 0v4',
  phone: 'M22 16.900v3a2 2 0 0 1-2.200 2A19.800 19.800 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700c.100 1 .400 1.900.700 2.800a2 2 0 0 1-.500 2.100L8.100 9.900a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.400c.900.300 1.800.600 2.800.700a2 2 0 0 1 1.700 2Z',
  mail: 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM2 7l10 7 10-7',
  menu: 'M4 6h16M4 12h16M4 18h16',
  id: 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM8.500 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 16c.500-1.500 2-2 3.500-2s3 .500 3.500 2M15 9h4M15 13h4',
  lift: 'M4 4v16M4 16h12M10 12h8v4M14 12V7M11 10l3-3 3 3',
  road: 'M5 21 8 3M19 21 16 3M12 5v3M12 11v3M12 17v3',
  alert: 'M12 3 2 20h20L12 3ZM12 10v4M12 17.500v.010',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 11v6M12 7.500v.010',
  euro: 'M18 6.500A7 7 0 0 0 6.500 12 7 7 0 0 0 18 17.500M4 10h9M4 14h9',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

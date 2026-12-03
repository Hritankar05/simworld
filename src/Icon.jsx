const icons = {
  github: <path fill="currentColor" stroke="none" d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.14.68-3.8-1.34-3.8-1.34-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.73 1.16 1.73 1.16 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.29-5.13-1.25-5.13-5.58 0-1.24.44-2.24 1.16-3.03-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.1 1.15a10.8 10.8 0 0 1 5.63 0c2.15-1.45 3.09-1.15 3.09-1.15.61 1.55.23 2.7.12 2.98.72.79 1.16 1.79 1.16 3.03 0 4.34-2.64 5.29-5.15 5.57.4.35.76 1.03.76 2.08v3.12c0 .3.2.65.77.54A11.25 11.25 0 0 0 12 .75Z" />,
  linkedin: <path fill="currentColor" stroke="none" d="M20.5 2h-17C2.67 2 2 2.66 2 3.48v17.04c0 .82.67 1.48 1.5 1.48h17c.83 0 1.5-.66 1.5-1.48V3.48C22 2.66 21.33 2 20.5 2ZM8 19H5V9.5h3V19ZM6.5 8.2a1.73 1.73 0 1 1 0-3.46 1.73 1.73 0 0 1 0 3.46ZM19 19h-3v-4.62c0-1.1-.02-2.52-1.56-2.52-1.56 0-1.8 1.2-1.8 2.44V19h-3V9.5h2.88v1.3h.04a3.16 3.16 0 0 1 2.84-1.56c3.04 0 3.6 1.98 3.6 4.55V19Z" />,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  diagonal: <path d="M6 18 18 6M8 6h10v10" />,
  lock: <><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v2" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8m-3 3 3 3" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
  chevron: <path d="m9 6 6 6-6 6" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />,
  network: <><path d="M6.5 7.5 10 11m7.5-3.5L14 11m-2 3v5" /><circle cx="5" cy="6" r="2" /><circle cx="19" cy="6" r="2" /><circle cx="12" cy="12" r="2.5" /><circle cx="12" cy="20" r="1.5" /></>,
  message: <path d="M20 4H4v12h5l3 4 3-4h5zM8 9h8m-8 3h5" />,

};

export function Icon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

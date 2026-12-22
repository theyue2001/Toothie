/**
 * Interface icons, drawn as rounded lines to sit next to the client's
 * blue-line characters. They are TEMPORARY stand-ins: the client's own UI
 * icons can replace them one by one (same names).
 */

const PATHS = {
  home: 'M3.5 11.5 12 4l8.5 7.5M5.8 10v9.5h12.4V10M10 19.5v-5.2h4v5.2',
  diary:
    'M4 5.6C6.5 4.2 9.5 4.2 12 5.6c2.5-1.4 5.5-1.4 8 0v12.9c-2.5-1.4-5.5-1.4-8 0-2.5-1.4-5.5-1.4-8 0zM12 5.6v12.9',
  shop: 'M3.5 10h17l-1.7 8.7a1.5 1.5 0 0 1-1.5 1.2H6.7a1.5 1.5 0 0 1-1.5-1.2zM8.2 10l2.8-5.4M15.8 10 13 4.6M9 13.6v3M12 13.6v3M15 13.6v3',
  games:
    'M7.2 8h9.6a4.6 4.6 0 0 1 4.5 5.5l-.6 3a2.4 2.4 0 0 1-4.3 1L14.8 15.6H9.2l-1.6 1.9a2.4 2.4 0 0 1-4.3-1l-.6-3A4.6 4.6 0 0 1 7.2 8zM7.6 10.9v3M6.1 12.4h3M15.6 11.4h.01M17.6 13.4h.01',
  tasks:
    'M9 3.2h6v3H9zM9 4.7H6.3A1.6 1.6 0 0 0 4.7 6.3v13A1.6 1.6 0 0 0 6.3 20.9h11.4a1.6 1.6 0 0 0 1.6-1.6v-13a1.6 1.6 0 0 0-1.6-1.6H15M8 11.2l1.5 1.5 2.4-2.6M8 16.2l1.5 1.5 2.4-2.6M14.4 11.8h2M14.4 16.8h2',
  album: 'M12 3.4l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
  gear: 'M12 8.7a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6zM12 2.8v2.7M12 18.5v2.7M2.8 12h2.7M18.5 12h2.7M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9',
  close: 'M6 6l12 12M18 6 6 18',
  health: 'M12 5.2v13.6M5.2 12h13.6',
  clean: 'M11 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7zM18.6 15.6v4.4M16.4 17.8h4.4',
  mood: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8.3 13.6c.8 1.6 2.1 2.4 3.7 2.4s2.9-.8 3.7-2.4M9 9.6h.01M15 9.6h.01',
  bond: 'M12 20s-7.6-4.7-7.6-10.3A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.6 2.5C19.6 15.3 12 20 12 20z',
  soundOn: 'M4 10v4h3.4L12 18V6L7.4 10zM15.4 9.4a3.6 3.6 0 0 1 0 5.2M17.8 7a7 7 0 0 1 0 10',
  soundOff: 'M4 10v4h3.4L12 18V6L7.4 10zM16 9.5l5 5M21 9.5l-5 5',
  check: 'M5 12.6l4.4 4.4L19 7.4',
  lock: 'M7.4 11V8.2a4.6 4.6 0 0 1 9.2 0V11M6.2 11h11.6a1 1 0 0 1 1 1v7.2a1 1 0 0 1-1 1H6.2a1 1 0 0 1-1-1V12a1 1 0 0 1 1-1z',
  next: 'M9 5l7 7-7 7',
  prev: 'M15 5l-7 7 7 7',
  tooth:
    'M7.6 3.6c-2.5 0-4 1.9-4 4.5 0 2.4.9 3.7 1.5 6 .5 2 .6 6.3 2.6 6.3 1.9 0 1.3-4.9 4.3-4.9s2.4 4.9 4.3 4.9c2 0 2.1-4.3 2.6-6.3.6-2.3 1.5-3.6 1.5-6 0-2.6-1.5-4.5-4-4.5-1.8 0-2.8 1-4.4 1s-2.6-1-4.4-1z',
  clinic:
    'M7 4.2c-2.2 0-3.5 1.7-3.5 4 0 2.1.8 3.3 1.3 5.3.5 1.8.5 5.6 2.3 5.6 1.7 0 1.2-4.4 3.8-4.4 1 0 1.5.6 1.9 1.4M10.9 5.1c1.4 0 2.3-.9 3.9-.9 2.2 0 3.5 1.7 3.5 4 0 .7-.1 1.3-.2 1.8M17.4 14v6M14.4 17h6',
  news: 'M4.8 4.6h11.6v13.6a1.6 1.6 0 0 0 3.2 0V8.6h-3.2M4.8 4.6v12.9A2.4 2.4 0 0 0 7.2 19.9h10.8M8 8.6h5.4M8 12h5.4M8 15.4h3.4',
  cards:
    'M5 7h8.6a1.5 1.5 0 0 1 1.5 1.5v10.6a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5V8.5A1.5 1.5 0 0 1 5 7zM9 3.6h9.6a1.5 1.5 0 0 1 1.5 1.5v11.3',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.4 15.4 20 20',
  restart: 'M19 12a7 7 0 1 1-2.2-5.1M19 4.4V8h-3.6',
  gift: 'M4.6 10.4h14.8v9.8H4.6zM3.6 7.2h16.8v3.2H3.6zM12 7.2v13M12 7.2C10.6 3.9 6.8 4.3 7.6 6.4c.6 1.1 4.4.8 4.4.8zM12 7.2c1.4-3.3 5.2-2.9 4.4-.8-.6 1.1-4.4.8-4.4.8z',
  door: 'M6.5 20.5V4.8a1.3 1.3 0 0 1 1.3-1.3h8.4a1.3 1.3 0 0 1 1.3 1.3v15.7M4 20.5h16M14.2 12.4h.01',
  bulb: 'M9.2 17.6h5.6M10 20.4h4M12 3.4a6 6 0 0 0-3.6 10.8c.5.4.8 1 .8 1.6v.2h5.6v-.2c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3.4z',
  pen: 'M4.5 19.5l1-4L16 5a1.9 1.9 0 0 1 2.7 0l.3.3a1.9 1.9 0 0 1 0 2.7L8.5 18.5zM14.2 6.8l3 3',
  clock: 'M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8zM12 7.6V12l3 2',
  star: 'M12 3.4l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
  moon: 'M19.4 14.4A8 8 0 0 1 9.6 4.6a8 8 0 1 0 9.8 9.8z',
} as const;

export type IconName = keyof typeof PATHS;

const NS = 'http://www.w3.org/2000/svg';

/** An inline SVG that takes the text colour of whatever it sits in. */
export function icon(name: IconName, cls = ''): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `icon ${cls}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', PATHS[name]);
  path.setAttribute('fill', name === 'star' ? 'currentColor' : 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2.2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  return svg;
}

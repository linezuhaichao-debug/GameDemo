// Build once at module load. Numeric references keep the SVG ASCII and its labels Chinese.
function icon(label, shapes) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${label}" focusable="false"><title>${label}</title>${shapes}</svg>`;
}

const speaker = `<path d="M3 9h3.5l5-4v14l-5-4H3Z"/>`;
const muted = icon('&#x5df2;&#x9759;&#x97f3;', `${speaker}<path d="m16 9.5 5 5m0-5-5 5"/>`);

export const svgIcons = {
  soundOn: icon('&#x97f3;&#x6548;&#x5df2;&#x5f00;&#x542f;',
    `${speaker}<path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.5 6a8.5 8.5 0 0 1 0 12"/>`),
  soundOff: muted,
  timer: icon('&#x5269;&#x4f59;&#x65f6;&#x95f4;',
    `<circle cx="12" cy="13.5" r="8"/><path d="M9.5 2h5M18 8l2-2M12 9.5v4l3 1.8"/>`),
  flag: icon('&#x9886;&#x5730;',
    `<path d="M5 21V5c5-4.5 9 2.5 15-1v10c-6 3.5-10-3.5-15 1"/>`),
  star: icon('&#x5f97;&#x5206;',
    `<path d="m12 2.8 3 5.8 6.5 1-4.7 4.6 1.1 6.5-5.9-3-5.9 3 1.1-6.5-4.7-4.6 6.5-1Z"/>`),
  level: icon('&#x7b49;&#x7ea7;',
    `<path d="m4 11 8-7 8 7m-16 8 8-7 8 7"/>`),
  play: icon('&#x5f00;&#x59cb;&#x6e38;&#x620f;',
    `<path d="M6 5a1.5 1.5 0 0 1 2.3-1.3l11.4 7a1.5 1.5 0 0 1 0 2.6l-11.4 7A1.5 1.5 0 0 1 6 19Z"/>`),
  retry: icon('&#x518d;&#x6765;&#x4e00;&#x5c40;',
    `<path d="M20.5 4v5.5H15m5.5 0A8.7 8.7 0 1 0 20 16"/>`),
  hand: icon('&#x5355;&#x6307;&#x62d6;&#x52a8;',
    `<path d="M8.5 14V8A1.8 1.8 0 0 1 12 8v2.5l5.6 1.4a3 3 0 0 1 2.2 3.4l-.6 3.5a3 3 0 0 1-3 2.5h-4.5a4 4 0 0 1-3-1.4l-4.4-5.1a1.7 1.7 0 0 1 2.3-2.4Z"/><path d="M5 7.5a5.3 5.3 0 0 1 10.5 0"/>`),
  warning: icon('&#x5371;&#x9669;',
    `<path d="m10.3 4.4-7.8 13a1.9 1.9 0 0 0 1.7 2.9h15.6a1.9 1.9 0 0 0 1.7-2.9l-7.8-13a2 2 0 0 0-3.4 0ZM12 9v4m0 3.5h.01"/>`),
  medal: icon('&#x5956;&#x7ae0;',
    `<path d="M8 10 4 3h5l3 5.5L15 3h5l-4 7"/><circle cx="12" cy="15" r="6.5"/><path d="m12 12.5 2.5 2.5-2.5 2.5L9.5 15Z"/>`),
  themeMeadow: icon('&#x8349;&#x5730;',
    `<path d="M5.5 17.5C2 10.5 7 6 14.4 5c2.5-.3 4.3-1 5.7-2.1 1.4 12.6-4.6 19.5-14.6 14.6ZM3 21c3-4.3 7-8.3 11.5-11"/>`),
  themeSun: icon('&#x6674;&#x65e5;',
    `<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>`),
  themeWave: icon('&#x6d77;&#x6d6a;',
    `<path d="M6.5 9.5a5.5 5.5 0 0 1 11 0M2.5 13q2.4 2 4.7 0t4.8 0 4.8 0 4.7 0M2.5 18q2.4 2 4.7 0t4.8 0 4.8 0 4.7 0"/>`),
  themeMoon: icon('&#x6708;&#x591c;',
    `<path d="M20.5 14.5A8.8 8.8 0 0 1 9.5 3.5a8.8 8.8 0 1 0 11 11ZM17 3v6m-3-3h6"/>`),
  lightning: icon('&#x95ea;&#x7535;&#x52a0;&#x901f;',
    `<path d="M14.5 2 4 13.5h6.5L9.5 22 20 10.5h-6.5Z"/>`),
  mute: muted,
  close: icon('&#x5173;&#x95ed;', `<path d="m5.5 5.5 13 13m0-13-13 13"/>`),
  back: icon('&#x8fd4;&#x56de;', `<path d="M20.5 12h-17M11 4.5 3.5 12l7.5 7.5"/>`),
};

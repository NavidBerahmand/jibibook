// Pocket-book covers, drawn from the catalogue alone so every book gets one, however many there are: a colour
// scheme, a two-colour screen-print motif, the series mark, title and author, and the house logo. A book may name
// its scheme and motif in catalog.json; otherwise both come from its id.
//
// The motif is printed as two plates: the second colour as a halftone screen, the ink as solid lines over it. The
// plates slip up and down a little, as on a cheap press, never sideways: every motif is mirror-symmetric and stays so.

// [paper, ink, second colour]. Every paper must stand out on both the light and the dark library background
// (contrast ≥ 2 with #efe8da and #141110), except black, which is kept on purpose.
export const SCHEMES = {
  red: ['#c8372b', '#1b1714', '#f0e6cf'],
  slate: ['#3e4a52', '#efe5cc', '#d94a35'],
  orange: ['#d9622b', '#1b1714', '#efe5cc'],
  black: ['#1f1b18', '#efe5cc', '#d9a425'],
  mustard: ['#d9a425', '#1b1714', '#c8372b'],
  teal: ['#1f6461', '#f0e6cf', '#e9a23b'],
  cobalt: ['#27467f', '#f0e6cf', '#e5533d'],
  olive: ['#5e6b34', '#f2e9d2', '#e0b13a'],
  rose: ['#d98f7a', '#1b1714', '#27467f'],
};

// "second colour shapes|ink lines", on a 100 × 100 box, symmetric about x = 50.
const MOTIFS = {
  owl: `<path d="M50 30c-6-4-14-6-20-12c0 8 2 13 4 16c-6 8-8 18-8 28c0 16 10 28 24 28s24-12 24-28c0-10-2-20-8-28c2-3 4-8 4-16c-6 6-14 8-20 12z"/>|<path d="M8 92c22-4 62-4 84 0" fill="none" stroke-width="3"/>`,
  eyes: `<path d="M10 50C26 26 74 26 90 50C74 74 26 74 10 50z"/>|<circle cx="50" cy="50" r="13"/><path d="M22 34l-6-8M36 28l-3-9M50 26v-9M64 28l3-9M78 34l6-8" fill="none" stroke-width="2.6"/>`,
  drops: `<path d="M50 10c10 15 15 22 15 30a15 15 0 0 1-30 0c0-8 5-15 15-30z"/><path d="M24 44c7 10 10 15 10 20a10 10 0 0 1-20 0c0-5 3-10 10-20z"/><path d="M76 44c7 10 10 15 10 20a10 10 0 0 1-20 0c0-5 3-10 10-20z"/>|<path d="M14 92h72" fill="none" stroke-width="2.6"/>`,
  fish: `<path d="M50 8c16 14 19 42 0 64c-19-22-16-50 0-64z"/><path d="M50 68l-14 20h28z"/>|<path d="M8 94q10.5-7 21 0t21 0t21 0t21 0" fill="none" stroke-width="2.6"/>`,
  nib: `<path d="M50 8l22 40l-22 44l-22-44z"/>|<path d="M50 48v44" fill="none" stroke-width="2.6"/><circle cx="50" cy="44" r="5"/><path d="M14 92h72" fill="none" stroke-width="2.6"/>`,
  bell: `<path d="M50 14c-16 0-24 14-24 30v20l-8 10h64l-8-10V44c0-16-8-30-24-30z"/>|<circle cx="50" cy="82" r="6"/><path d="M50 6v8" fill="none" stroke-width="3"/>`,
  houses: `<path d="M8 90V58l14-14l14 14v32z"/><path d="M36 90V42l14-16l14 16v48z"/><path d="M64 90V58l14-14l14 14v32z"/>|<path d="M17 66h10v10H17zM46 50h8v8h-8zM46 66h8v8h-8zM73 66h10v10H73z"/><path d="M4 90h92" fill="none" stroke-width="2.6"/>`,
  field: `<circle cx="50" cy="40" r="18"/>|<path d="M6 58h88M6 68h88M6 78h88M6 88h88" fill="none" stroke-width="3"/>`,
  orbits: `<circle cx="50" cy="50" r="10"/><circle cx="10" cy="50" r="4"/><circle cx="90" cy="50" r="4"/>|<ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke-width="2.4"/><ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke-width="2.4" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke-width="2.4" transform="rotate(120 50 50)"/>`,
  sunset: `<path d="M14 62a36 36 0 0 1 72 0z"/>|<path d="M6 68h88M14 76h72M24 84h52M34 92h32" fill="none" stroke-width="3"/>`,
  news: `<path d="M14 14h72v76H14z"/>|<path d="M22 24h56M22 32h56" fill="none" stroke-width="3.4"/><path d="M22 44h24M22 51h24M22 58h24M22 65h24M22 72h24M22 79h24M54 44h24M54 51h24M54 58h24M54 65h24M54 72h24M54 79h24" fill="none" stroke-width="2"/>`,
  road: `<path d="M44 22h12l30 70H14z"/>|<path d="M6 22h88" fill="none" stroke-width="2.6"/><path d="M50 26v64" fill="none" stroke-width="2.4" stroke-dasharray="5 5"/>`,
  bicorne: `<path d="M10 64C22 40 38 28 50 28S78 40 90 64C70 57 30 57 10 64z"/>|<circle cx="50" cy="44" r="6"/><path d="M10 64C30 57 70 57 90 64" fill="none" stroke-width="3"/><path d="M14 90h72" fill="none" stroke-width="2.6"/>`,
  syringe: `<path d="M40 24h20v46H40z"/>|<path d="M36 10h28M50 10v14M34 24h32M42 36h16M42 47h16M42 58h16M50 76v18" fill="none" stroke-width="2.6"/><path d="M45 70h10l-2 6h-6z"/>`,
  stone: `<path d="M30 90V40a20 20 0 0 1 40 0v50z"/>|<path d="M40 50h20M40 59h20M40 68h20" fill="none" stroke-width="2.6"/><path d="M6 90h88" fill="none" stroke-width="3"/>`,
  puppet: `<path d="M50 10L90 92H10z"/>|<path d="M28 12h44" fill="none" stroke-width="3"/><path d="M34 12v38M66 12v38M50 12v24" fill="none" stroke-width="1.4"/><circle cx="50" cy="41" r="5"/><path d="M44 48h12v16H44z"/><path d="M44 50l-10 0M56 50l10 0M47 64l-4 14M53 64l4 14" fill="none" stroke-width="2.6"/>`,
  dhow: `<path d="M48 14L20 62h28zM52 14l28 48H52z"/><path d="M14 68h72l-10 14H24z"/>|<path d="M50 10v58" fill="none" stroke-width="2.6"/><path d="M14 68h72" fill="none" stroke-width="3"/><path d="M8 94q10.5-7 21 0q10.5-7 21 0q10.5-7 21 0q10.5-7 21 0" fill="none" stroke-width="2.6"/>`,
  chandelier: `<path d="M16 54h68l-10 12H26z"/><circle cx="25" cy="30" r="7"/><circle cx="50" cy="22" r="7"/><circle cx="75" cy="30" r="7"/>|<path d="M50 4v14M30 66v10M40 66v14M50 66v18M60 66v14M70 66v10" fill="none" stroke-width="2"/><path d="M22 38h6v16h-6zM47 30h6v24h-6zM72 38h6v16h-6z"/><path d="M16 54h68" fill="none" stroke-width="3"/>`,
  cradle: `<path d="M20 44h60c0 18-12 28-30 28S20 62 20 44z"/>|<path d="M16 44h68" fill="none" stroke-width="3"/><path d="M30 68l-6 16M70 68l6 16" fill="none" stroke-width="2.6"/><path d="M10 80Q50 96 90 80" fill="none" stroke-width="3"/>`,
  fog: `<path d="M6 62q11-8 22 0q11-8 22 0q11-8 22 0q11-8 22 0V94H6z"/>|<path d="M10 18h80M22 28h56M10 38h80M26 48h48" fill="none" stroke-width="3"/><path d="M6 62q11-8 22 0q11-8 22 0q11-8 22 0q11-8 22 0" fill="none" stroke-width="2.6"/>`,
  cage: `<path d="M26 86V46a24 24 0 0 1 48 0v40z"/>|<path d="M50 8v14M34 30v56M42 23v63M50 22v64M58 23v63M66 30v56" fill="none" stroke-width="1.8"/><circle cx="50" cy="8" r="3" fill="none" stroke-width="2"/><path d="M20 86h60M26 60h48" fill="none" stroke-width="3"/>`,
  wall: `<path d="M12 22h76v42H12z"/><path d="M42 68h16l16 26H26z"/>|<path d="M12 22h76M12 36h76M12 50h76M12 64h76M31 22v14M69 22v14M50 36v14M24 36v14M76 36v14M31 50v14M69 50v14" fill="none" stroke-width="2.2"/><path d="M38 80q6-4 12 0q6-4 12 0M32 89q9-4 18 0q9-4 18 0" fill="none" stroke-width="2"/>`,
  chessqueen: `<path d="M38 34h24l-4 40h-16z"/><path d="M28 84c0-8 8-12 22-12s22 4 22 12z"/>|<path d="M36 34l-6-16l10 8l10-14l10 14l10-8l-6 16z"/><circle cx="50" cy="9" r="3"/><path d="M36 50h28M34 74h32M22 86h56" fill="none" stroke-width="3"/>`,
  beehive: `<path d="M22 84V58c0-18 12-32 28-32s28 14 28 32v26z"/>|<path d="M28 44h44M23 56h54M22 68h56M14 84h72" fill="none" stroke-width="2.6"/><path d="M50 18v8" fill="none" stroke-width="2.4"/><circle cx="50" cy="77" r="4.5"/>`,
  minaret: `<path d="M18 92V40l4-8l4 8v52zM74 92V40l4-8l4 8v52z"/><path d="M32 92V64c0-12 8-20 18-24c10 4 18 12 18 24v28z"/>|<path d="M22 32V18M78 32V18M50 40V28" fill="none" stroke-width="2.4"/><path d="M15 52h14M71 52h14M15 70h14M71 70h14M10 92h80" fill="none" stroke-width="2.6"/><path d="M44 92V78a6 6 0 0 1 12 0v14z"/>`,
  kaaba: `<path d="M24 34h52v54H24z"/>|<path d="M24 46h52" fill="none" stroke-width="5"/><path d="M24 34h52v54H24z" fill="none" stroke-width="2.4"/><path d="M45 88V64h10v24z"/><path d="M8 88h84" fill="none" stroke-width="3"/>`,
  lantern: `<path d="M36 34h28l4 8v34l-4 8H36l-4-8V42z"/>|<path d="M34 28h32l-4-8H38z"/><circle cx="50" cy="12" r="6" fill="none" stroke-width="2.6"/><path d="M50 18v2M32 42h36M32 76h36M40 42v34M60 42v34" fill="none" stroke-width="2.2"/><path d="M50 50c5 7 5 12 0 16c-5-4-5-9 0-16z"/><path d="M30 88h40" fill="none" stroke-width="3"/>`,
  seven: `<circle cx="50" cy="52" r="32"/>|<path d="M33 32L50 72L67 32" fill="none" stroke-width="7" stroke-linejoin="round"/><path d="M14 92h72" fill="none" stroke-width="2.6"/>`,
  inkwell: `<path d="M30 52h40v34H30z"/><path d="M40 40h20v12H40z"/>|<path d="M30 52h40v34H30zM40 40h20v12" fill="none" stroke-width="2.4"/><path d="M50 4v24" fill="none" stroke-width="3"/><path d="M45 28h10l-5 16z"/><path d="M36 66h28M36 74h28" fill="none" stroke-width="2.2"/><path d="M14 86h72" fill="none" stroke-width="3"/>`,
  olivewire: `<path d="M50 14c18 0 30 10 30 24c0 12-12 20-30 20s-30-8-30-20c0-14 12-24 30-24z"/>|<path d="M50 90V56M50 66l-10-10M50 66l10-10" fill="none" stroke-width="3"/><path d="M6 74h88" fill="none" stroke-width="2"/><path d="M14 70l6 8M20 70l-6 8M32 70l6 8M38 70l-6 8M47 70l6 8M53 70l-6 8M62 70l6 8M68 70l-6 8M80 70l6 8M86 70l-6 8" fill="none" stroke-width="1.8"/><path d="M10 90h80" fill="none" stroke-width="2.6"/>`,
  eiffel: `<path d="M47 8h6l3 26l6 20l10 36H58c0-8-4-14-8-14s-8 6-8 14H28l10-36l6-20z"/>|<path d="M50 2v6M42 34h16M35 54h30M24 90h52" fill="none" stroke-width="3"/><path d="M47 8L38 54L28 90M53 8l9 46l10 36" fill="none" stroke-width="2"/><path d="M42 90c0-8 4-14 8-14s8 6 8 14" fill="none" stroke-width="2.4"/>`,
  sword: `<path d="M4 90L28 48l10 14l12-28l12 28l10-14l24 42z"/>|<circle cx="50" cy="8" r="4"/><path d="M50 12v8M40 20h20" fill="none" stroke-width="3"/><path d="M47 20h6v34l-3 6l-3-6z"/><path d="M4 90h92" fill="none" stroke-width="2.6"/>`,
  leaf: `<path d="M50 8C72 26 76 58 50 80C24 58 28 26 50 8z"/>|<path d="M50 14v80" fill="none" stroke-width="2.8"/><path d="M50 34l-12-8M50 34l12-8M50 48l-16-10M50 48l16-10M50 62l-14-10M50 62l14-10" fill="none" stroke-width="2"/><path d="M20 94h60" fill="none" stroke-width="2.6"/>`,
  globe: `<circle cx="50" cy="44" r="30"/>|<circle cx="50" cy="44" r="30" fill="none" stroke-width="2.4"/><ellipse cx="50" cy="44" rx="13" ry="30" fill="none" stroke-width="2"/><path d="M20 44h60M24 30h52M24 58h52M50 14v60" fill="none" stroke-width="2"/><path d="M50 74v10M34 88h32" fill="none" stroke-width="3"/>`,
  alachiq: `<path d="M50 6L82 50H18z"/>|<path d="M42 17l8-11l8 11l-4 4l-4-3l-4 3z"/><path d="M20 90c0-22 13-36 30-36s30 14 30 36z" fill="none" stroke-width="2.6"/><path d="M50 54v36M35 60l-6 30M65 60l6 30M22 76h56" fill="none" stroke-width="1.8"/><path d="M44 90v-12h12v12" fill="none" stroke-width="2.4"/><path d="M6 90h88" fill="none" stroke-width="2.6"/>`,
  brokenhive: `<circle cx="22" cy="74" r="13"/><circle cx="50" cy="74" r="13"/><circle cx="78" cy="74" r="13"/><circle cx="36" cy="50" r="13"/><circle cx="64" cy="50" r="13"/><circle cx="50" cy="26" r="13"/>|<circle cx="22" cy="74" r="3"/><circle cx="50" cy="74" r="3"/><circle cx="78" cy="74" r="3"/><circle cx="36" cy="50" r="3"/><circle cx="64" cy="50" r="3"/><path d="M50 13l-4 7l7 5l-6 7l3 7" fill="none" stroke-width="2.4"/><path d="M4 90h92" fill="none" stroke-width="2.6"/>`,
  towertomb: `<path d="M50 8L74 40H26z"/>|<path d="M30 40h40v46H30z" fill="none" stroke-width="2.8"/><path d="M36 40v46M43 40v46M57 40v46M64 40v46" fill="none" stroke-width="1.6"/><path d="M44 86V70c0-4 3-7 6-7s6 3 6 7v16" /><path d="M50 4v6" fill="none" stroke-width="2.4"/><path d="M8 86h84" fill="none" stroke-width="2.6"/><path d="M14 86c0-10 4-16 8-16s8 6 8 16M70 86c0-10 4-16 8-16s8 6 8 16" fill="none" stroke-width="2"/>`,
  envelope: `<path d="M14 30h72v48H14z"/>|<path d="M14 30h72v48H14z" fill="none" stroke-width="2.8"/><path d="M14 30l36 28l36-28M14 78l26-24M86 78L60 54" fill="none" stroke-width="2.2"/><circle cx="50" cy="58" r="6"/>`,
  pomegranate: `<path d="M50 26c20 0 32 14 32 32s-14 32-32 32s-32-14-32-32s12-32 32-32z"/>|<path d="M40 26l-4-12l8 6l6-10l6 10l8-6l-4 12" fill="none" stroke-width="2.6"/><circle cx="40" cy="54" r="3.4"/><circle cx="60" cy="54" r="3.4"/><circle cx="50" cy="64" r="3.4"/><circle cx="36" cy="68" r="3.4"/><circle cx="64" cy="68" r="3.4"/><circle cx="50" cy="78" r="3.4"/><circle cx="50" cy="46" r="3.4"/>`,
  blackboard: `<path d="M16 18h68v46H16z"/>|<path d="M16 18h68v46H16z" fill="none" stroke-width="3"/><path d="M28 64L20 92M72 64l8 28M50 64v26" fill="none" stroke-width="2.8"/><path d="M14 68h72" fill="none" stroke-width="2.4"/><path d="M26 32h18M56 32h18M26 44h48M26 54h30" fill="none" stroke-width="2"/><path d="M50 10v8" fill="none" stroke-width="2.4"/>`,
  saz: `<path d="M50 46c14 0 22 10 22 22s-10 24-22 24s-22-12-22-24s8-22 22-22z"/>|<path d="M46 8h8v40h-8z"/><path d="M42 12h16M42 20h16M44 28h12M44 36h12" fill="none" stroke-width="2"/><circle cx="50" cy="70" r="6"/><path d="M50 48v40" fill="none" stroke-width="1.4"/><path d="M40 86h20" fill="none" stroke-width="2.6"/>`,
  handmirror: `<ellipse cx="50" cy="36" rx="24" ry="28"/>|<ellipse cx="50" cy="36" rx="24" ry="28" fill="none" stroke-width="3"/><path d="M46 64h8v28h-8z"/><path d="M40 92h20" fill="none" stroke-width="3"/><path d="M38 24c4-6 10-9 16-9" fill="none" stroke-width="2.2"/><circle cx="50" cy="66" r="4"/>`,
  perfume: `<path d="M50 36c18 0 28 12 28 28s-12 28-28 28s-28-12-28-28s10-28 28-28z"/>|<path d="M44 22h12v14H44z" fill="none" stroke-width="2.8"/><path d="M50 4c6 6 8 10 8 13s-4 5-8 5s-8-2-8-5s2-7 8-13z"/><path d="M28 58h44M24 70h52" fill="none" stroke-width="2"/><circle cx="24" cy="18" r="2.6"/><circle cx="76" cy="18" r="2.6"/><circle cx="30" cy="8" r="1.8"/><circle cx="70" cy="8" r="1.8"/>`,
  kuzeh: `<path d="M40 22h20l-2 10c12 4 20 16 20 30c0 16-12 28-28 28s-28-12-28-28c0-14 8-26 20-30z"/>|<path d="M36 18h28" fill="none" stroke-width="3.4"/><path d="M30 40c-10 0-14 6-14 12s4 10 10 10M70 40c10 0 14 6 14 12s-4 10-10 10" fill="none" stroke-width="3"/><path d="M26 60h48M28 70h44" fill="none" stroke-width="1.8"/><path d="M50 4c-4 4-4 8 0 10c4-2 4-6 0-10z"/>`,
  dervish: `<path d="M50 40c-6 0-8 8-10 20L18 88h64L60 60c-2-12-4-20-10-20z"/>|<path d="M45 8h10l2 20H43z"/><circle cx="50" cy="34" r="5"/><path d="M45 44L26 26M55 44l19-18" fill="none" stroke-width="3.2"/><path d="M28 80c14 6 30 6 44 0M34 68c10 4 22 4 32 0" fill="none" stroke-width="1.8"/>`,
  scales: `<path d="M10 54h28c0 9-6 14-14 14s-14-5-14-14zM62 54h28c0 9-6 14-14 14s-14-5-14-14z"/>|<path d="M48 14h4v70h-4z"/><path d="M36 90h28" fill="none" stroke-width="4"/><path d="M14 24h72" fill="none" stroke-width="3"/><circle cx="50" cy="12" r="4"/><path d="M24 24L12 54M24 24l12 30M76 24L64 54M76 24l12 30" fill="none" stroke-width="1.4"/>`,
  wellmoon: `<circle cx="50" cy="30" r="16"/>|<path d="M24 64h52v26H24z" fill="none" stroke-width="3"/><path d="M20 62h60" fill="none" stroke-width="3.4"/><path d="M24 72h52M24 81h52M37 64v8M63 64v8M50 72v9M37 81v9M63 81v9" fill="none" stroke-width="1.6"/><path d="M50 50v10M42 52l-4 6M58 52l4 6" fill="none" stroke-width="2"/>`,
  blackstar: `<path d="M50.0 16.0L44.3 36.1L26.0 26.0L36.1 44.3L16.0 50.0L36.1 55.7L26.0 74.0L44.3 63.9L50.0 84.0L55.7 63.9L74.0 74.0L63.9 55.7L84.0 50.0L63.9 44.3L74.0 26.0L55.7 36.1z"/>|<circle cx="50" cy="50" r="9"/><path d="M14 88l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2zM86 88l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2z" transform="translate(0 -6)"/><circle cx="50" cy="50" r="40" fill="none" stroke-width="1.4"/>`,
  tragicmask: `<path d="M22 14c18-6 38-6 56 0c2 30-6 62-28 76c-22-14-30-46-28-76z"/>|<path d="M30 40c4-6 12-6 16 2c-6 4-12 4-16-2zM70 40c-4-6-12-6-16 2c6 4 12 4 16-2z"/><path d="M38 72c6-6 18-6 24 0c-4-2-8-3-12-3s-8 1-12 3z"/><path d="M28 30l16 4M72 30l-16 4" fill="none" stroke-width="2.4"/><path d="M50 46v12" fill="none" stroke-width="2"/>`,
  overcoat: `<path d="M36 26l14 10l14-10l14 8l4 56H18l4-56z"/>|<path d="M50 6c4 0 6 3 6 6s-6 4-6 8" fill="none" stroke-width="2.4"/><path d="M50 20L22 34h56z" fill="none" stroke-width="2.4"/><path d="M50 36v54" fill="none" stroke-width="2"/><circle cx="54" cy="50" r="2.2"/><circle cx="54" cy="62" r="2.2"/><circle cx="54" cy="74" r="2.2"/><path d="M36 26l8 20l6-10M64 26l-8 20l-6-10" fill="none" stroke-width="2"/>`,
  tulip: `<path d="M26 16l10 8l7-14l7 12l7-12l7 14l10-8c4 22-6 36-24 36s-28-14-24-36z"/>|<path d="M50 52v40" fill="none" stroke-width="3"/><path d="M50 66c-10-8-20-6-24 0c8 4 16 4 24 0zM50 76c10-8 20-6 24 0c-8 4-16 4-24 0z"/><path d="M50 58l-5-3M50 86l5-3" fill="none" stroke-width="2"/>`,
  samovar: `<path d="M38 32h24c8 10 10 24 8 34c-2 8-8 12-20 12s-18-4-20-12c-2-10 0-24 8-34z"/>|<path d="M40 18c0-6 20-6 20 0v8H40z"/><path d="M50 6v6" fill="none" stroke-width="3"/><path d="M36 28h28" fill="none" stroke-width="3"/><path d="M32 40c-8 0-8 10 0 10M68 40c8 0 8 10 0 10" fill="none" stroke-width="2.4"/><path d="M44 58h12M50 58v8" fill="none" stroke-width="3"/><path d="M40 78l-6 12h32l-6-12" fill="none" stroke-width="2.6"/>`,
  blossom: `<circle cx="50.0" cy="8.0" r="5.0"/><circle cx="57.6" cy="13.5" r="5.0"/><circle cx="54.7" cy="22.5" r="5.0"/><circle cx="45.3" cy="22.5" r="5.0"/><circle cx="42.4" cy="13.5" r="5.0"/><circle cx="28.0" cy="33.0" r="4.3"/><circle cx="34.7" cy="37.8" r="4.3"/><circle cx="32.1" cy="45.7" r="4.3"/><circle cx="23.9" cy="45.7" r="4.3"/><circle cx="21.3" cy="37.8" r="4.3"/><circle cx="72.0" cy="33.0" r="4.3"/><circle cx="78.7" cy="37.8" r="4.3"/><circle cx="76.1" cy="45.7" r="4.3"/><circle cx="67.9" cy="45.7" r="4.3"/><circle cx="65.3" cy="37.8" r="4.3"/><circle cx="30.0" cy="60.0" r="3.7"/><circle cx="35.7" cy="64.1" r="3.7"/><circle cx="33.5" cy="70.9" r="3.7"/><circle cx="26.5" cy="70.9" r="3.7"/><circle cx="24.3" cy="64.1" r="3.7"/><circle cx="70.0" cy="60.0" r="3.7"/><circle cx="75.7" cy="64.1" r="3.7"/><circle cx="73.5" cy="70.9" r="3.7"/><circle cx="66.5" cy="70.9" r="3.7"/><circle cx="64.3" cy="64.1" r="3.7"/>|<path d="M50 26v68M50 50L32 42M50 50l18-8M50 74L34 68M50 74l16-6" fill="none" stroke-width="2.6"/><circle cx="50" cy="16" r="3"/><circle cx="28" cy="40" r="2.6"/><circle cx="72" cy="40" r="2.6"/><circle cx="30" cy="66" r="2.2"/><circle cx="70" cy="66" r="2.2"/>`,
  padlock: `<path d="M24 46h52v44H24z"/>|<path d="M34 46V32c0-10 7-18 16-18s16 8 16 18v14" fill="none" stroke-width="5"/><circle cx="50" cy="62" r="6"/><path d="M47 64h6l2 14h-10z"/><path d="M24 52h52M24 84h52" fill="none" stroke-width="1.6"/>`,
  kashkul: `<path d="M14 54c10 4 26 6 36 6s26-2 36-6c-2 16-18 26-36 26S16 70 14 54z"/><path d="M10 50c4 2 8 3 12 3M90 50c-4 2-8 3-12 3" fill="none" stroke-width="4" stroke-linecap="round"/>|<path d="M50 14L22 56M50 14L78 56M50 14v44" fill="none" stroke-width="1.8"/><circle cx="50" cy="12" r="4"/><path d="M50 80v8" fill="none" stroke-width="2"/><path d="M46 88h8l-2 8h-4z"/>`,
  compass: `<circle cx="50" cy="52" r="34"/>|<circle cx="50" cy="52" r="28" fill="none" stroke-width="1.6"/><path d="M50 22l7 30h-14z"/><path d="M43 52h14l-7 30z" fill="none" stroke-width="1.8"/><circle cx="50" cy="52" r="3"/><path d="M50 10v6M46 12h8M22 52h4M74 52h4M50 84v4" fill="none" stroke-width="2"/>`,
  kianicrown: `<path d="M22 80V40l14 14 14-22 14 22 14-14v40z"/>|<path d="M20 80h60v9H20z"/><path d="M24 68h52" fill="none" stroke-width="2"/><circle cx="50" cy="56" r="5"/><circle cx="35" cy="60" r="3"/><circle cx="65" cy="60" r="3"/><circle cx="22" cy="38" r="3"/><circle cx="78" cy="38" r="3"/><path d="M50 30c-6-6-6-16 0-24 6 8 6 18 0 24z"/>`,
  lotus: `<path d="M50 20c-10 12-12 30 0 48 12-18 10-36 0-48z"/><path d="M50 68c-14-4-26-14-30-30 14 0 26 10 30 30zM50 68c14-4 26-14 30-30-14 0-26 10-30 30z"/>|<path d="M50 68c-10-2-20-8-26-18M50 68c10-2 20-8 26-18" fill="none" stroke-width="1.6"/><path d="M14 76c8-3 14-3 22 0s14 3 28 0 14-3 22 0M20 86c8-3 14-3 20 0s14 3 20 0 12-3 20 0" fill="none" stroke-width="2.2"/>`,
  fox: `<path d="M18 16l20 22h24l20-22-4 36c-4 16-16 28-28 34-12-6-24-18-28-34z"/>|<path d="M24 24l10 12M76 24L66 36" fill="none" stroke-width="2"/><path d="M34 52l10 4-10 2zM66 52l-10 4 10 2z"/><path d="M44 78h12l-6 7z"/><path d="M30 62c8 6 14 10 20 14 6-4 12-8 20-14" fill="none" stroke-width="1.6"/>`,
  roulette: `<circle cx="50" cy="54" r="40"/>|<circle cx="50" cy="54" r="38" fill="none" stroke-width="1.6"/><circle cx="50" cy="54" r="30" fill="none" stroke-width="1.6"/><path d="M50.0 24.0L50.0 16.0" fill="none" stroke-width="2"/><path d="M60.3 25.8L63.0 18.3" fill="none" stroke-width="2"/><path d="M69.3 31.0L74.4 24.9" fill="none" stroke-width="2"/><path d="M76.0 39.0L82.9 35.0" fill="none" stroke-width="2"/><path d="M79.5 48.8L87.4 47.4" fill="none" stroke-width="2"/><path d="M79.5 59.2L87.4 60.6" fill="none" stroke-width="2"/><path d="M76.0 69.0L82.9 73.0" fill="none" stroke-width="2"/><path d="M69.3 77.0L74.4 83.1" fill="none" stroke-width="2"/><path d="M60.3 82.2L63.0 89.7" fill="none" stroke-width="2"/><path d="M50.0 84.0L50.0 92.0" fill="none" stroke-width="2"/><path d="M39.7 82.2L37.0 89.7" fill="none" stroke-width="2"/><path d="M30.7 77.0L25.6 83.1" fill="none" stroke-width="2"/><path d="M24.0 69.0L17.1 73.0" fill="none" stroke-width="2"/><path d="M20.5 59.2L12.6 60.6" fill="none" stroke-width="2"/><path d="M20.5 48.8L12.6 47.4" fill="none" stroke-width="2"/><path d="M24.0 39.0L17.1 35.0" fill="none" stroke-width="2"/><path d="M30.7 31.0L25.6 24.9" fill="none" stroke-width="2"/><path d="M39.7 25.8L37.0 18.3" fill="none" stroke-width="2"/><circle cx="50" cy="54" r="9"/><path d="M50 30v48M26 54h48" fill="none" stroke-width="2.4"/><circle cx="50" cy="20" r="4"/>`,
  scarletletter: `<path d="M50 10c12 8 26 8 34 4 2 22 2 46-6 64-8 6-18 10-28 12-10-2-20-6-28-12-8-18-8-42-6-64 8 4 22 4 34-4z"/>|<path d="M50 24L32 76h8l4-12h12l4 12h8zM47 56l3-11 3 11z"/><path d="M28 76h16M56 76h16" fill="none" stroke-width="3"/><path d="M26 20c8 4 16 2 24-4 8 6 16 8 24 4" fill="none" stroke-width="1.6" stroke-dasharray="2 3"/><circle cx="50" cy="84" r="2.5"/>`,
  moon: `<circle cx="50" cy="62" r="26"/>|<path d="M50 10l2.5 7.5l7.5 2.5l-7.5 2.5l-2.5 7.5l-2.5-7.5l-7.5-2.5l7.5-2.5zM20 24l1.5 4l4 1.5l-4 1.5l-1.5 4l-1.5-4l-4-1.5l4-1.5zM80 24l1.5 4l4 1.5l-4 1.5l-1.5 4l-1.5-4l-4-1.5l4-1.5z"/>`,
};

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = (o, id, n) => Object.keys(o)[hash(id + n) % Object.keys(o).length];

export function look(b) {
  const scheme = SCHEMES[b.scheme] ?? SCHEMES[pick(SCHEMES, b.id, 's')];
  const motif = MOTIFS[b.motif] ? b.motif : pick(MOTIFS, b.id, 'm');
  return { scheme, motif };
}

const vars = ([paper, ink, second]) => `--pb-paper:${paper};--pb-ink:${ink};--pb-second:${second}`;
// Near-black paper: the logo turns over, a white disc with a black bird.
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((l, c, i) => l + c * [0.2126, 0.7152, 0.0722][i], 0);
const dark = ([paper]) => (lum(paper) < 0.03 ? ' dark' : '');

// ---- halftone
const CELL = 2.2, N = 200, SEC = 'translate(0 1)', INK = 'translate(0 -.4)';
const cover = {};  // motif -> coverage of its second-colour shapes, N × N, 0..1
const screens = {};  // motif + colour -> blob URL of its dot screen, made once: books share motifs and colours

function coverage(shapes) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 100 100"><g fill="#000" stroke="#000">${shapes}</g></svg>`;
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const c = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, N, N).data, a = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) a[i] = d[i * 4 + 3] / 255;
      res(a);
    };
    img.onerror = () => res(new Float32Array(N * N));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

function sample(a, x, y) {
  let s = 0, n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const px = Math.round((x * N) / 100) + dx, py = Math.round((y * N) / 100) + dy;
    if (px < 0 || py < 0 || px >= N || py >= N) continue;
    s += a[py * N + px]; n++;
  }
  return n ? s / n : 0;
}

// A 45° screen. Dots are fullest away from a light at the top centre; the right half reads the left half's
// coverage, so the two sides get the very same dots.
function screen(motif, colour) {
  const key = motif + colour;
  if (screens[key]) return screens[key];
  const a = cover[motif], c = Math.SQRT1_2, k = Math.ceil(75 / CELL);
  let dots = '';
  for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) {
    const u = i * CELL, v = j * CELL, x = 50 + u * c - v * c, y = 50 + u * c + v * c;
    if (x < 0 || y < 0 || x > 100 || y > 100) continue;
    const cov = sample(a, x < 50 ? x : 100 - x, y);
    if (cov < 0.02) continue;
    const tone = Math.min(1, 0.3 + Math.hypot(x - 50, y - 22) / 85);
    const r = CELL * 0.56 * Math.sqrt(cov * tone);
    if (r >= 0.12) dots += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r.toFixed(2)}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="${colour}">${dots}</svg>`;
  return (screens[key] = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
}

// Rasterises every motif once; covers can be drawn after this resolves.
let ready;
export const prepare = () => (ready ??= Promise.all(Object.entries(MOTIFS).map(async ([m, s]) => { cover[m] = await coverage(s.split('|')[0]); })));

function art(motif, [, , second]) {
  const ink = MOTIFS[motif].split('|')[1];
  return `<svg class="pb-art" viewBox="0 0 100 100" aria-hidden="true">
    <image href="${screen(motif, second)}" width="100" height="100" transform="${SEC}"/><g class="ink" transform="${INK}">${ink}</g></svg>`;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function coverHTML(b) {
  const { scheme, motif } = look(b);
  return `<div class="pb${dark(scheme)}" style="${vars(scheme)}">
    <div class="pb-top"><span class="pb-mark">کتاب جیبی</span></div>
    ${art(motif, scheme)}
    <h3 class="pb-title${[...(b.title ?? '')].length > 24 ? ' pb-long' : ''}">${esc(b.title)}</h3>
    <p class="pb-author">${esc(b.author)}</p>
    <svg class="pb-seal" aria-hidden="true"><use href="#i-logo"/></svg><i class="pb-grain" aria-hidden="true"></i>
  </div>`;
}

/** Single source of truth for product identity shown in the UI (kept in sync with package.json by a test). */
export const APP_NAME = 'Analog Schematic Studio';
export const APP_VERSION = '2.0.0';
export const APP_TAGLINE = 'Analog CMOS schematic editor for the browser';
export const APP_LICENSE = 'MIT';
/** Set this to the public repository URL before publishing (leave empty to hide the link). */
export const APP_REPOSITORY_URL = 'https://github.com/quantj-x/analog-schematic-studio';

export interface ThirdPartyNotice {
  name: string;
  license: string;
  role: string;
}

/** Packages shipped in the production bundle (direct dependencies and their bundled sub-dependencies). */
export const THIRD_PARTY_NOTICES: ThirdPartyNotice[] = [
  { name: 'React / React DOM', license: 'MIT', role: 'User interface runtime' },
  { name: 'Zustand', license: 'MIT', role: 'Editor state store' },
  { name: 'Lucide React', license: 'ISC', role: 'Interface icons' },
  { name: 'jsPDF', license: 'MIT', role: 'PDF document writer' },
  { name: 'svg2pdf.js', license: 'MIT', role: 'Vector SVG to PDF conversion' },
  { name: 'fflate', license: 'MIT', role: 'Compression (bundled by jsPDF)' },
  { name: 'canvg, html2canvas', license: 'MIT', role: 'Optional jsPDF modules (lazy-loaded)' },
  { name: 'DOMPurify', license: 'Apache-2.0 OR MPL-2.0', role: 'Optional jsPDF module (lazy-loaded)' },
  { name: 'core-js, regenerator-runtime, @babel/runtime', license: 'MIT', role: 'Runtime helpers bundled by dependencies' },
];

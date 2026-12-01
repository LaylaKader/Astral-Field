import { readFileSync, writeFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const template = read('../src/index.html');
const styles = read('../dist/style.css');
const renderer = read('../dist/birds.js').replace(/^export function drawBird/m, 'function drawBird');
const app = read('../dist/app.js').replace(/^import \{ drawBird \} from '\.\/birds\.js';\s*/, '');

// Serve the base experience in one response. Camera support still loads MediaPipe on demand.
const page = template
  .replace('<!-- APP_STYLES -->', () => `<style>\n${styles}</style>`)
  .replace('<!-- APP_SCRIPT -->', () => `<script type="module">\n${renderer}\n${app}</script>`);
writeFileSync(new URL('../dist/index.html', import.meta.url), page);

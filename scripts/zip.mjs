// Packs only the files the extension needs into dist/dialogue-<version>.zip (for the Chrome Web Store, or sharing).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { root } from './browser.mjs';

const { version } = JSON.parse(readFileSync(`${root}manifest.json`, 'utf8'));
const files = ['manifest.json', 'sw.js', 'offscreen.html', 'offscreen.js', 'dsp.js', 'core.js', 'popup.html', 'popup.js', 'tokens.css', 'fonts', 'icons'];
mkdirSync(`${root}dist`, { recursive: true });
const out = `dist/dialogue-${version}.zip`;
execFileSync('zip', ['-r', '-X', '-q', out, ...files, '-x', 'icons/*.svg'], { cwd: root, stdio: 'inherit' });
console.log('wrote', out);

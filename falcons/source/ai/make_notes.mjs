// Joins the hand-written notes with the text of every part on the page. The result is what the AI knows.
import fs from 'fs'; import { PARTS, GROUPS, ORDER } from '../src/parts.js';
const here = new URL('.', import.meta.url).pathname; let s = fs.readFileSync(here + 'notes.md', 'utf8').trim() + '\n\n# EVERY PART (id in brackets)\n';
for (const [g, name] of GROUPS) { s += `## ${name}\n`; for (const id of ORDER.filter(i => PARTS[i].g === g)) { const p = PARTS[id]; s += `- [${id}] ${p.n}${p.aka ? ` (also called ${p.aka})` : ''}: ${p.is} ${p.does} ${p.f.map(([k, v]) => `${k}: ${v}`).join('. ')}.${p.note ? ' ' + p.note : ''} Question "${p.ask}" Answer: ${p.a}\n`; } }
fs.writeFileSync(here + 'src/notes.txt', s); fs.mkdirSync(here + '../static', { recursive: true }); fs.writeFileSync(here + '../static/notes.txt', s); console.log('notes', s.length, 'letters, about', Math.round(s.length / 4), 'tokens');

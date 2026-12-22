// The question box on the right. Uses the AI when it is connected (config.json), and the car notes when it is not.
import { PARTS, ORDER } from './parts.js';
import { quick } from './answers.js';
const POOL = ['How does the car drive itself?', 'How strong is the frame?', 'How big is the car?', 'What changed in this draft?', 'How much does the car weigh?', 'What do the lights mean?', 'How do you take the battery out?', 'What is Formula Student?', 'Is the car built yet?', 'Can a person stop the car?', 'How fast can it go?', 'How do I play the game?'];
const FIRST = ['How does the car drive itself?', 'How strong is the frame?', 'What does the battery do?', 'Is the car built yet?'];
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
export class Chat {
  constructor(o) {
    Object.assign(this, o); this.turns = []; this.busy = false; this.ai = '';
    this.form.addEventListener('submit', e => { e.preventDefault(); this.ask(this.input.value); });
    this.input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.ask(this.input.value); } }); this.input.addEventListener('input', () => this.grow());
    this.add('bot', 'Hi! Press any part of the car, or ask me something about it.'); this.suggest(FIRST);
    fetch('config.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(c => { this.ai = String(c.ai || '').replace(/\/+$/, ''); this.note(); }).catch(() => this.note());
  }
  note() { this.state.textContent = this.ai ? 'Short answers from an AI that knows this car.' : 'The AI is not switched on yet. For now, answers come from the car notes.'; this.state.dataset.on = this.ai ? '1' : '0'; }
  grow() { const t = this.input; t.style.height = 'auto'; const h = t.scrollHeight; t.style.height = Math.min(120, h) + 'px'; t.style.overflowY = h > 120 ? 'auto' : 'hidden'; }
  suggest(list) { this.sugg.replaceChildren(...list.map(q => { const b = el('button', 'chip', q); b.type = 'button'; b.onclick = () => this.ask(q); return b; })); }
  game(on) { if (!this.turns.length) this.suggest(on ? ['How do I play the game?', 'Which keys do I use?', 'Is the campus in the game real?'] : FIRST); }      // questions that fit the Drive area
  more(part) {                                                   // three new questions, first about the same kind of part
    const asked = new Set(this.turns.filter(t => t[0] === 'u').map(t => t[1])), g = part && PARTS[part].g; const a = g ? ORDER.filter(id => PARTS[id].g === g).map(id => PARTS[id].ask).filter(q => !asked.has(q)).slice(0, 2) : [];
    this.suggest([...new Set(a), ...POOL.filter(q => !asked.has(q) && !a.includes(q))].slice(0, 3));
  }
  add(who, text) { const m = el('div', 'msg ' + who); this.log.append(m); this.fill(m, text); this.down(); return m; }
  down() { this.log.scrollTop = this.log.scrollHeight; }
  fill(m, text) {                                               // plain text with [[part|words]] links
    m.replaceChildren(); const clean = text.replace(/\[\[show:[a-z_]*\]\]/g, '').replace(/\*\*|__|^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '').replace(/\s?—\s?/g, ', ').replace(/\[\[[^\]]*$/, '').trim();
    for (const para of clean.split(/\n+/)) { const p = el('p'); p.dir = 'auto'; let i = 0; for (const x of para.matchAll(/\[\[([a-z_]+)\|([^\]]+)\]\]/g)) { p.append(para.slice(i, x.index)); i = x.index + x[0].length; if (PARTS[x[1]]) { const b = el('button', 'plink', x[2]); b.type = 'button'; b.onclick = () => this.onPart(x[1]); p.append(b); } else p.append(x[2]); } p.append(para.slice(i)); m.append(p); }
  }
  async ask(q, part) {
    q = (q || '').trim().slice(0, 400); if (!q || this.busy) return; part = part || this.context(); this.busy = true; this.form.classList.add('busy'); this.input.value = ''; this.grow(); this.add('you', q); this.sugg.replaceChildren(); const m = this.add('bot', ''); m.classList.add('wait'); m.append(el('span', 'dots')); this.down(); let got = '', shown = false, later = '';
    const show = () => { const s = got.match(/\[\[show:([a-z_]+)\]\]/); if (s && !shown && PARTS[s[1]]) { shown = true; if (!this.onPart(s[1], true)) later = s[1]; } }, button = id => { const b = el('button', 'plink big', 'Show me: ' + PARTS[id].n); b.type = 'button'; b.onclick = () => this.onPart(id); m.append(b); };
    try {
      if (!this.ai) throw 0; const c = new AbortController(), kill = setTimeout(() => c.abort(), 30000);
      const r = await fetch(this.ai + '/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, part: part || '', ...(this.where ? this.where() : {}), log: this.turns.slice(-6) }), signal: c.signal }); if (!r.ok) { let e = {}; try { e = await r.json(); } catch { } clearTimeout(kill); throw e; }
      const rd = r.body.getReader(), dec = new TextDecoder(); for (;;) { const { done, value } = await rd.read(); if (done) break; got += dec.decode(value, { stream: true }); if (got.trim()) { m.classList.remove('wait'); this.fill(m, got); show(); this.down(); } } clearTimeout(kill); if (!got.trim()) throw 0; if (later) button(later);          // on a phone the question box covers the car, so a button shows the part
    } catch (e) {
      if (!got.trim()) { await new Promise(r => setTimeout(r, 260)); const a = quick(q, part); got = a.t; m.classList.remove('wait'); this.fill(m, got); if (a.show && !a.none) button(a.show); if (this.ai) m.append(el('p', 'small', e && e.msg ? e.msg : 'The AI did not answer, so this is from the car notes.')); }
    }
    this.turns.push(['u', q], ['a', got.replace(/\[\[show:[a-z_]*\]\]/g, '').trim().slice(0, 600)]); this.busy = false; this.form.classList.remove('busy'); this.more(part); this.down();
  }
}

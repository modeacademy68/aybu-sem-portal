/* RoboRace Academy — sözdizimi renklendirmeli hafif kod editörü. */
(function () {
  const RR = (window.RR = window.RR || {});

  const KW = new Set('if else for while do return break continue switch case default true false const static volatile unsigned'.split(' '));
  const TY = new Set('void int float long double bool boolean byte char String uint8_t int16_t uint16_t word short'.split(' '));
  const API = new Set(['mesafeOku', 'ultrasonikOku', 'cizgiSol', 'cizgiOrta', 'cizgiSag', 'motorlar', 'motorSol', 'motorSag', 'ileri', 'geri', 'solaDon', 'sagaDon', 'dur', 'delay', 'millis', 'micros', 'Serial', 'pinMode', 'digitalRead', 'digitalWrite', 'analogRead', 'analogWrite', 'constrain', 'map', 'random', 'abs', 'min', 'max', 'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'A0', 'A1', 'A2', 'IR_SOL', 'IR_ORTA', 'IR_SAG']);

  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function highlight(src) {
    const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(^[ \t]*#\w+)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(\s*\()?/gm;
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      last = re.lastIndex;
      const [all, com, str, pre, num, id, call] = m;
      if (com) out += `<span class="tk-com">${esc(com)}</span>`;
      else if (str) out += `<span class="tk-str">${esc(str)}</span>`;
      else if (pre) out += `<span class="tk-pre">${esc(pre)}</span>`;
      else if (num) out += `<span class="tk-num">${num}</span>`;
      else if (id) {
        const cls = KW.has(id) ? 'tk-kw' : TY.has(id) ? 'tk-ty' : API.has(id) ? 'tk-api' : call ? 'tk-fn' : '';
        out += (cls ? `<span class="${cls}">${id}</span>` : id) + (call || '');
      } else out += esc(all);
    }
    return out + esc(src.slice(last)) + '\n';
  }

  class CodeEditor {
    constructor({ textarea, hl, gutter, onInput }) {
      this.ta = textarea; this.hl = hl; this.gutter = gutter;
      this.onInput = onInput;
      this.errLine = null;
      this.ta.addEventListener('input', () => { this.errLine = null; this.refresh(); this.onInput && this.onInput(this.value); });
      this.ta.addEventListener('scroll', () => this.syncScroll());
      this.ta.addEventListener('keydown', (e) => this.keys(e));
    }
    get value() { return this.ta.value; }
    set(value) { this.ta.value = value; this.errLine = null; this.refresh(); }
    markError(line) { this.errLine = line; this.refresh(); }
    refresh() {
      this.hl.innerHTML = highlight(this.ta.value);
      const n = this.ta.value.split('\n').length;
      let g = '';
      for (let i = 1; i <= n; i++) g += i === this.errLine ? `<span class="err">● ${i}</span>\n` : i + '\n';
      this.gutter.innerHTML = g;
      this.syncScroll();
    }
    syncScroll() {
      this.hl.scrollTop = this.ta.scrollTop;
      this.hl.scrollLeft = this.ta.scrollLeft;
      this.gutter.scrollTop = this.ta.scrollTop;
    }
    keys(e) {
      const ta = this.ta;
      if (e.key === 'Tab') {
        e.preventDefault();
        document.execCommand('insertText', false, '  ');
      } else if (e.key === 'Enter') {
        const before = ta.value.slice(0, ta.selectionStart);
        const lineStart = before.lastIndexOf('\n') + 1;
        const indent = /^[ \t]*/.exec(before.slice(lineStart))[0];
        const extra = /\{\s*$/.test(before) ? '  ' : '';
        e.preventDefault();
        document.execCommand('insertText', false, '\n' + indent + extra);
      } else if (e.key === '}' ) {
        const before = ta.value.slice(0, ta.selectionStart);
        const lineStart = before.lastIndexOf('\n') + 1;
        if (/^[ \t]+$/.test(before.slice(lineStart)) && before.length - lineStart >= 2) {
          e.preventDefault();
          ta.setSelectionRange(ta.selectionStart - 2, ta.selectionStart);
          document.execCommand('insertText', false, '}');
        }
      }
    }
  }
  RR.CodeEditor = CodeEditor;
})();

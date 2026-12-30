// Wordből, Google Dokumentumokból másolva a sima szövegmezőben elveszne a dőlt betű.
// Ha van benne dőlt rész, *csillagok* közé tesszük. Ha nincs, a böngésző szokásos beillesztése fut.
const TOMB = /^(P|DIV|H[1-6]|LI|BLOCKQUOTE|TR|SECTION|ARTICLE)$/;

export function htmlbol(html) {
  let dolt = false;
  const jar = (n, d) => {
    if (n.nodeType === 3) { const t = n.data.replace(/[ \t\r\n]+/g, ' '); return d && t.trim() ? t.replace(/^(\s*)(.*?)(\s*)$/, '$1\u0001$2\u0002$3') : t; }
    if (n.nodeType !== 1 || /^(STYLE|SCRIPT|HEAD|TITLE|META)$/.test(n.tagName)) return '';
    if (n.tagName === 'BR') return '\n';
    const st = n.style?.fontStyle, most = st ? st === 'italic' : d || n.tagName === 'I' || n.tagName === 'EM'; if (most) dolt = true;
    const t = [...n.childNodes].map(x => jar(x, most)).join(''); return TOMB.test(n.tagName) ? `\n\n${t.trim()}\n\n` : t;
  };
  const t = jar(new DOMParser().parseFromString(html, 'text/html').body, false);
  return dolt ? t.replace(/\u0002(\s*)\u0001/g, '$1').replace(/[\u0001\u0002]/g, '*').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim() : null;
}

export function doltBeillesztes(mezo) {
  mezo.addEventListener('paste', e => {
    const t = htmlbol(e.clipboardData?.getData('text/html') || ''); if (!t) return; e.preventDefault();
    if (!document.execCommand('insertText', false, t)) { mezo.setRangeText(t, mezo.selectionStart, mezo.selectionEnd, 'end'); mezo.dispatchEvent(new Event('input', { bubbles: true })); }   // az execCommand után a visszavonás is működik
  });
}

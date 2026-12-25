// Bold-text helpers. Bold is stored as **markdown** in the plain string fields
// (identity, hotel, notes, log steps) and rendered as <strong> wherever the UI
// shows HTML. contenteditable fields round-trip through elToMd()/mdToHtml().

export function mdToHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

// Reads a contenteditable element back to markdown text: <b>/<strong> become
// **…**, everything else flattens to plain text (keeps stored data clean even
// if the user pastes rich text).
export function elToMd(el) {
  const holder = document.createElement('div');
  holder.style.cssText =
    'position:absolute;left:-9999px;top:0;white-space:pre-wrap;word-break:break-word;';
  holder.innerHTML = el.innerHTML;
  holder.querySelectorAll('b, strong, span[style]').forEach(n => {
    const isBold = /^(B|STRONG)$/.test(n.tagName) ||
      /font-weight:\s*bold/i.test(n.getAttribute('style') || '');
    if (!isBold || n.textContent.includes('**')) return;
    const marker = document.createElement('span');
    marker.textContent = '**' + n.textContent + '**';
    n.replaceWith(marker);
  });
  document.body.appendChild(holder);
  const text = holder.innerText.replace(/\u00a0/g, ' ');
  holder.remove();
  return text.replace(/^\n+|\n+$/g, '');
}

// Plain text for exports: drop the ** markers.
export function stripMd(s) {
  return String(s ?? '').replace(/\*\*/g, '');
}

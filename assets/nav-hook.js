/* "题库" opens the practice page; a "课件目录" entry (chapter / slide-type index) is added next to it. */
(function () {
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('nav button, .rail button');
    if (!b) return;
    if (b.hasAttribute('data-slides')) { e.preventDefault(); e.stopPropagation(); location.href = './slides.html'; return; }
    if (/题库/.test(b.textContent || '')) { e.preventDefault(); e.stopPropagation(); location.href = './practice.html'; }
  }, true);
  function addEntry() {
    var navs = document.querySelectorAll('nav, .rail');
    for (var i = 0; i < navs.length; i++) {
      var n = navs[i]; if (n.querySelector('[data-slides]')) continue;
      var q = null, bs = n.querySelectorAll('button');
      for (var j = 0; j < bs.length; j++) if (/题库/.test(bs[j].textContent || '')) { q = bs[j]; break; }
      if (!q) continue;
      var c = q.cloneNode(true); c.setAttribute('data-slides', '1'); c.classList.remove('active', 'on', 'selected'); c.removeAttribute('aria-current');
      var walker = document.createTreeWalker(c, NodeFilter.SHOW_TEXT), t, done = false;
      while ((t = walker.nextNode())) { if (/题库/.test(t.nodeValue)) { t.nodeValue = t.nodeValue.replace('题库', '课件目录'); done = true; } else if (t.nodeValue.trim() === '✦') t.nodeValue = t.nodeValue.replace('✦', '▤'); }
      if (!done) c.textContent = '课件目录';
      q.parentNode.appendChild(c);
    }
  }
  new MutationObserver(addEntry).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', addEntry);
})();

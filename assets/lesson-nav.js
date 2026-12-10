/* Chapter-section and slide-type navigation inside the 学习空间 lesson viewer.
   Adds (1) a course-map filter / ordering above the lesson list and (2) a panel above the
   slide viewer with the lecture's outline sections and a "只看某类页面" filter.
   Only adds its own nodes and attributes; never removes React-owned DOM. */
(function () {
  var SEC_ZH = {
    'dsfb-01': ['开场与目录', '数字化（革命）演进', '数据', '数据科学', '商业中的数据科学', '商业案例：客户流失'],
    'dsfb-02': ['开场与目录', '确定数据来源', '选择数据：哪些数据有用', '清洗数据', '变换数据'],
    'dsfb-03': ['开场与目录', '分类树', '回归树'],
    'dsfb-04': ['开场与目录', '评估方法（样本划分）', '二分类评估指标', '多分类评估指标', '回归评估指标'],
    'dsfb-05': ['开场与目录', 'K 近邻', '集成方法', 'Bagging（装袋法）', 'Boosting（提升法）', '随机森林', '偏差、方差与集成'],
    'dsfb-06': ['开场与目录', '神经元模型', '网络结构', '学习 / 训练', '学习与过拟合', '演示'],
    'dsfb-07': ['开场与目录', '基本术语', '经典时间序列预测方法', '大数据时代的时间序列预测', '全局时间序列预测模型', '时间序列预测的未来'],
    'dsfb-08': ['开场与目录', '聚类', '关联分析', '序列分析', '自编码器', '描述性分析'],
    'dsfb-09': ['开场与目录', '预测模型的问题', '因果推断', '挑战', '方法', '评估', '案例', '结语'],
    'dsfb-10': ['开场与目录', '成本敏感的基础', '基于利润的成本敏感评估', '成本敏感决策', '用 CSLogit 做成本敏感学习'],
    'credit-01': ['开场与目录', '信用风险建模', '巴塞尔协议', '巴塞尔信用风险建模方法', '巴塞尔风险权重函数', 'IFRS 9'],
    'credit-02': ['开场与目录', 'PD 建模', 'LGD 建模', 'EAD 建模', '信用风险模型生命周期'],
    'guest-03': ['全部页面'], 'guest-04': ['全部页面'],
    'guest-05': ['开场与目录', '以数据为中心的 AI', '以模型为中心的 AI', '法律考量']
  };
  var KINDS = [['formula', '公式'], ['chart', '图表'], ['example', '例子'], ['question', '课堂问题'], ['process', '流程'], ['table', '表格']];
  var GROUPS = [['all', '全部'], ['dsfb', '正课'], ['credit', '信用风险'], ['guest', '嘉宾讲座']];
  var SORT_CH = ['dsfb-01', 'dsfb-02', 'dsfb-03', 'dsfb-04', 'dsfb-05', 'dsfb-06', 'dsfb-07', 'dsfb-08', 'dsfb-09', 'dsfb-10', 'credit-01', 'credit-02', 'guest-03', 'guest-04', 'guest-05'];
  var SK = 'dsfb-lesson-nav-v1';
  var S = { group: 'all', sort: 'course', kind: '' };
  try { var sv = JSON.parse(localStorage.getItem(SK) || '{}'); if (sv) S = Object.assign(S, sv); } catch (e) {}
  function save() { try { localStorage.setItem(SK, JSON.stringify(S)); } catch (e) {} }
  var CACHE = {}, LOADING = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function idFromLabel(t) { var m = /(DSFB|CREDIT|GUEST)\s*0?(\d+)/i.exec(t || ''); return m ? m[1].toLowerCase() + '-' + ('0' + m[2]).slice(-2) : null; }
  function activeLesson() { var b = document.querySelector('.lesson-index button.active'); return b ? idFromLabel(b.textContent) : null; }
  function pageSelect() { return document.querySelector('.lesson-sheet select'); }
  function currentPage() { var s = pageSelect(); return s ? parseInt(s.value, 10) || 0 : 0; }
  function jump(idx) {
    var s = pageSelect(); if (!s) return;
    var setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    setter.call(s, String(idx));
    s.dispatchEvent(new Event('change', { bubbles: true }));
    var room = document.querySelector('.slide-classroom'); if (room) room.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function sections(l, pages) {
    var secs = [], cur = 0;
    pages.forEach(function (p, i) {
      var m = /^\s*(\d{1,2})[\.\)]\s+(.+)/.exec(p.title || ''), n = m ? parseInt(m[1], 10) : 0;
      if (m && n === cur + 1 && p.kind !== 'agenda') { secs.push({ from: i }); cur = n; }
    });
    if (!secs.length || secs[0].from > 0) secs.unshift({ from: 0 });
    secs.forEach(function (s, k) { s.to = k + 1 < secs.length ? secs[k + 1].from - 1 : pages.length - 1; s.zh = (SEC_ZH[l] || [])[k] || ('第 ' + (k + 1) + ' 部分'); });
    return secs;
  }
  function load(l) {
    if (CACHE[l] || LOADING[l]) return;
    LOADING[l] = 1;
    fetch('./slide-data/' + l + '.json').then(function (r) { return r.json(); }).then(function (pages) {
      CACHE[l] = { pages: pages, secs: sections(l, pages) }; refresh(true);
    }).catch(function () { LOADING[l] = 0; });
  }

  /* ---- course map: filter + ordering ---- */
  function mapBar() {
    var aside = document.querySelector('.lesson-index'); if (!aside) return;
    var bar = aside.querySelector('.lnav-map');
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'lnav-map';
      var head = aside.firstElementChild;
      if (head && head.nextSibling) aside.insertBefore(bar, head.nextSibling); else aside.appendChild(bar);
      bar.addEventListener('click', function (e) {
        var t = e.target.closest('button'); if (!t) return;
        e.stopPropagation();
        if (t.dataset.g) S.group = t.dataset.g;
        if (t.dataset.sort) S.sort = t.dataset.sort;
        save(); applyMap(); drawMap();
      });
    }
    drawMap(); applyMap();
  }
  function drawMap() {
    var bar = document.querySelector('.lnav-map'); if (!bar) return;
    bar.innerHTML = '<div class="lnav-row">' + GROUPS.map(function (g) { return '<button data-g="' + g[0] + '"' + (S.group === g[0] ? ' class="on"' : '') + '>' + g[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lnav-row lnav-sort"><span>排列</span><button data-sort="course"' + (S.sort === 'course' ? ' class="on"' : '') + '>上课顺序</button><button data-sort="chapter"' + (S.sort === 'chapter' ? ' class="on"' : '') + '>按章节</button></div>';
  }
  function applyMap() {
    var aside = document.querySelector('.lesson-index'); if (!aside) return;
    aside.setAttribute('data-lnav-sort', S.sort);
    [].forEach.call(aside.querySelectorAll(':scope > button'), function (b) {
      var id = idFromLabel(b.textContent) || '';
      var hide = S.group !== 'all' && id.indexOf(S.group) !== 0 && !b.classList.contains('active');
      if (hide) b.setAttribute('data-lnav-hide', ''); else b.removeAttribute('data-lnav-hide');
      var o = SORT_CH.indexOf(id);
      b.style.order = S.sort === 'chapter' && o >= 0 ? String(o + 2) : '';
    });
  }

  /* ---- panel above the slide viewer ---- */
  var last = '';
  function panel() {
    var sheet = document.querySelector('.lesson-sheet'), room = document.querySelector('.slide-classroom');
    if (!sheet || !room) return null;
    var p = sheet.querySelector(':scope > .lnav');
    if (!p) {
      p = document.createElement('section'); p.className = 'lnav';
      sheet.insertBefore(p, room);
      p.addEventListener('click', function (e) {
        var t = e.target.closest('button'); if (!t) return;
        if (t.dataset.go != null) { jump(+t.dataset.go); return; }
        if (t.dataset.k != null) { S.kind = S.kind === t.dataset.k ? '' : t.dataset.k; save(); refresh(true); return; }
        if (t.dataset.step) { stepKind(+t.dataset.step); }
      });
    } else if (p.nextElementSibling !== room) sheet.insertBefore(p, room);
    return p;
  }
  function stepKind(dir) {
    var l = activeLesson(), d = CACHE[l]; if (!d || !S.kind) return;
    var cur = currentPage(), idx = [];
    d.pages.forEach(function (pg, i) { if (pg.kind === S.kind) idx.push(i); });
    var t = dir > 0 ? idx.filter(function (i) { return i > cur; })[0] : idx.filter(function (i) { return i < cur; }).pop();
    if (t != null) jump(t);
  }
  function refresh(force) {
    mapBar();
    var p = panel(); if (!p) return;
    var l = activeLesson(); if (!l) return;
    if (!CACHE[l]) { load(l); if (!p.innerHTML) p.innerHTML = '<p class="lnav-load">正在读取本章小节…</p>'; return; }
    var cur = currentPage(), key = l + '|' + cur + '|' + S.kind;
    if (!force && key === last) return; last = key;
    var d = CACHE[l], h = '';
    var si = 0; d.secs.forEach(function (s, k) { if (s.from <= cur) si = k; });
    h += '<div class="lnav-head"><b>本章小节</b><span>第 ' + (si + 1) + ' / ' + d.secs.length + ' 节 · ' + esc(d.secs[si].zh) + '</span></div>';
    h += '<div class="lnav-secs">' + d.secs.map(function (s, k) {
      return '<button data-go="' + s.from + '"' + (k === si ? ' class="on"' : '') + '><em>' + (k + 1) + '</em>' + esc(s.zh) + '<small>' + (s.from + 1) + '–' + (s.to + 1) + '</small></button>';
    }).join('') + '</div>';
    var counts = {}; d.pages.forEach(function (pg) { counts[pg.kind] = (counts[pg.kind] || 0) + 1; });
    h += '<div class="lnav-kinds"><span>只看</span>' + KINDS.filter(function (k) { return counts[k[0]]; }).map(function (k) {
      return '<button data-k="' + k[0] + '"' + (S.kind === k[0] ? ' class="on"' : '') + '>' + k[1] + ' <small>' + counts[k[0]] + '</small></button>';
    }).join('') + '</div>';
    if (S.kind) {
      var list = [];
      d.pages.forEach(function (pg, i) { if (pg.kind === S.kind) list.push([i, pg]); });
      var name = KINDS.filter(function (k) { return k[0] === S.kind; })[0][1];
      h += '<div class="lnav-pages"><div class="lnav-step"><button data-step="-1">← 上一个' + name + '页</button><button data-step="1">下一个' + name + '页 →</button></div>' +
        list.map(function (x) {
          return '<button data-go="' + x[0] + '"' + (x[0] === cur ? ' class="on"' : '') + '><em>p.' + (x[0] + 1) + '</em>' + esc((x[1].title || '').replace(/\s+/g, ' ').slice(0, 60)) + '</button>';
        }).join('') + '</div>';
    }
    p.innerHTML = h;
    var on = p.querySelector('.lnav-secs .on'); if (on && on.scrollIntoView && p.querySelector('.lnav-secs').scrollWidth > p.querySelector('.lnav-secs').clientWidth) {
      var box = p.querySelector('.lnav-secs'); box.scrollLeft = on.offsetLeft - box.clientWidth / 2 + on.clientWidth / 2;
    }
  }
  var t = 0;
  function tick() { clearTimeout(t); t = setTimeout(function () { refresh(false); }, 60); }
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) { var n = muts[i].target; if (n.closest && n.closest('.lnav, .lnav-map')) continue; tick(); return; }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'value'] });
  document.addEventListener('change', function (e) { if (e.target.closest && e.target.closest('.lesson-sheet')) tick(); }, true);
  document.addEventListener('click', function () { setTimeout(tick, 80); }, true);
})();

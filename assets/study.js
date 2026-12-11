/* 小白课 study layer: micro-checkpoints, scene cards, short reader cards, checkpoint quizzes
   (+1 / −⅓ / 0 with skip), reading aids, plus the course-map filter and section / slide-type jump.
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
  var CHN = { 'dsfb-01': '第 1 章', 'dsfb-02': '第 2 章', 'dsfb-03': '第 3 章', 'dsfb-04': '第 4 章', 'dsfb-05': '第 5 章', 'dsfb-06': '第 6 章', 'dsfb-07': '第 7 章', 'dsfb-08': '第 8 章', 'dsfb-09': '第 9 章', 'dsfb-10': '第 10 章', 'credit-01': '信用风险 1', 'credit-02': '信用风险 2', 'guest-03': '嘉宾讲座', 'guest-04': '嘉宾讲座', 'guest-05': '嘉宾讲座' };
  var KINDS = [['formula', '公式'], ['chart', '图表'], ['example', '例子'], ['question', '课堂问题'], ['process', '流程'], ['table', '表格']];
  var GROUPS = [['all', '全部'], ['dsfb', '正课'], ['credit', '信用风险'], ['guest', '嘉宾讲座']];
  var SORT_CH = ['dsfb-01', 'dsfb-02', 'dsfb-03', 'dsfb-04', 'dsfb-05', 'dsfb-06', 'dsfb-07', 'dsfb-08', 'dsfb-09', 'dsfb-10', 'credit-01', 'credit-02', 'guest-03', 'guest-04', 'guest-05'];
  var SRC_RANK = ['exam-photo', 'exam-style', 'mock', 'official', 'scenario', 'generated'];
  var L = 'ABCD';
  var SK = 'dsfb-lesson-nav-v1', AK = 'dsfb-study-v1', PK = 'dsfb-practice-v1';
  var S = { group: 'all', sort: 'course', kind: '', wide: false, spot: false, sceneHide: {} };
  try { var sv = JSON.parse(localStorage.getItem(SK) || '{}'); if (sv) S = Object.assign(S, sv); } catch (e) {}
  var A = { ans: {} };
  try { var av = JSON.parse(localStorage.getItem(AK) || '{}'); if (av && av.ans) A = av; } catch (e) {}
  function save() { try { localStorage.setItem(SK, JSON.stringify(S)); } catch (e) {} }
  function saveA() { try { localStorage.setItem(AK, JSON.stringify(A)); } catch (e) {} }
  var CACHE = {}, LOADING = {}, QFORCE = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function plain(s) { return String(s || '').replace(/\*\*/g, ''); }
  function idFromLabel(t) { var m = /(DSFB|CREDIT|GUEST)\s*0?(\d+)/i.exec(t || ''); return m ? m[1].toLowerCase() + '-' + ('0' + m[2]).slice(-2) : null; }
  function activeLesson() { var b = document.querySelector('.lesson-index button.active'); return b ? idFromLabel(b.textContent) : null; }
  function pageSelect() { return document.querySelector('.lesson-sheet select'); }
  function currentPage() { var s = pageSelect(); return s ? parseInt(s.value, 10) || 0 : 0; }
  function jump(idx, toQuiz) {
    var s = pageSelect(); if (!s) return;
    var setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    setter.call(s, String(idx));
    s.dispatchEvent(new Event('change', { bubbles: true }));
    setTimeout(function () {
      var el = toQuiz ? document.querySelector('.lquiz') : document.querySelector('.lnav');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  }

  /* ---------- data ---------- */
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
  function pickQuiz(l, from, to) {
    var D = window.PRACTICE_DATA; if (!D) return [];
    var c = D.filter(function (q) { return q.l === l && q.p > 0 && q.p - 1 >= from && q.p - 1 <= to; });
    c.sort(function (a, b) { return (SRC_RANK.indexOf(a.s) - SRC_RANK.indexOf(b.s)) || (a.p - b.p); });
    var out = [], pages = {};
    c.forEach(function (q) { if (out.length < 2 && !pages[q.p]) { out.push(q.i); pages[q.p] = 1; } });
    c.forEach(function (q) { if (out.length < 2 && out.indexOf(q.i) < 0) out.push(q.i); });
    return out;
  }
  function checkpoints(l) {
    var d = CACHE[l]; if (!d) return [];
    if (d.cps && d.cpsQ === !!window.PRACTICE_DATA) return d.cps;
    var plan = window.DSFB_STUDY && window.DSFB_STUDY[l], cps = [];
    if (plan) {
      cps = plan.checkpoints.map(function (c) { return Object.assign({}, c, { from0: c.from - 1, to0: c.to - 1, authored: true }); });
    } else {
      d.secs.forEach(function (s, k) {
        var len = s.to - s.from + 1, n = Math.max(1, Math.ceil(len / 8)), size = Math.ceil(len / n);
        for (var j = 0; j < n; j++) {
          var f = s.from + j * size, t = Math.min(s.to, f + size - 1); if (f > t) continue;
          cps.push({ id: (k + 1) + (n > 1 ? String.fromCharCode(65 + j) : ''), sec: '第 ' + (k + 1) + ' 节', title: s.zh + (n > 1 ? '（' + (j + 1) + '/' + n + '）' : ''), from0: f, to0: t });
        }
      });
      cps.forEach(function (c) { c.quiz = pickQuiz(l, c.from0, c.to0); });
    }
    d.cps = cps; d.cpsQ = !!window.PRACTICE_DATA;
    return cps;
  }
  function cpAt(l, cur) { var cps = checkpoints(l), r = null; cps.forEach(function (c, i) { if (c.from0 <= cur) r = i; }); return r == null ? 0 : r; }
  function cardFor(l, cur) {
    var plan = window.DSFB_STUDY && window.DSFB_STUDY[l]; if (!plan) return null;
    var n = cur + 1, hit = null;
    plan.pages.forEach(function (x) { if (n >= x[0] && n <= x[1]) hit = { from: x[0], to: x[1], c: x[2] }; });
    return hit;
  }
  function load(l) {
    if (CACHE[l] || LOADING[l]) return;
    LOADING[l] = 1;
    fetch('./slide-data/' + l + '.json').then(function (r) { return r.json(); }).then(function (pages) {
      CACHE[l] = { pages: pages, secs: sections(l, pages) }; refresh(true);
    }).catch(function () { LOADING[l] = 0; });
  }
  var qLoading = false;
  function loadQuestions() {
    if (window.PRACTICE_DATA || qLoading) return; qLoading = true;
    var s = document.createElement('script'); s.src = './practice-data.js?v=3';
    s.onload = function () { BY = {}; (window.PRACTICE_DATA || []).forEach(function (q) { BY[q.i] = q; }); refresh(true); };
    document.head.appendChild(s);
  }
  var BY = {};
  function cpKey(l, c) { return l + '|' + c.id; }
  function cpDone(c) { return c.quiz && c.quiz.length && c.quiz.every(function (id) { return A.ans[id]; }); }
  function score(id) { var a = A.ans[id], q = BY[id]; if (!a || !q) return null; if (a.k === 'skip') return 0; return a.k === q.a ? 1 : -1 / 3; }
  function fmt(x) { return x === 0 ? '0' : (x > 0 ? '+' : '−') + (Math.abs(Math.abs(x) - 1 / 3) < 1e-9 ? '⅓' : Math.abs(x) % 1 ? Math.abs(x).toFixed(2) : String(Math.abs(x))); }
  function fmtSum(x) { var n = Math.round(x * 3); var whole = Math.trunc(n / 3), rem = Math.abs(n % 3); var sign = n < 0 ? '−' : ''; var w = Math.abs(whole); return sign + (w || !rem ? w : '') + (rem ? (w ? ' ' : '') + (rem === 1 ? '⅓' : '⅔') : ''); }

  /* ---------- write the answer into the practice record (same fields as practice.html) ---------- */
  function record(id, ok) {
    try {
      var st = JSON.parse(localStorage.getItem(PK) || 'null') || { recs: {} }; st.recs = st.recs || {};
      var r = st.recs[id] || (st.recs[id] = { n: 0, w: 0, c: 0, st: 0 });
      r.n++; r.last = Date.now(); r.u = Date.now();
      if (ok) { r.c++; r.st++; r.lr = 'r'; if (r.wb && !r.m && r.st >= 2) { r.m = true; r.mAt = Date.now(); } }
      else { r.w++; r.st = 0; r.lr = 'w'; r.wl = Date.now(); r.wb = true; r.m = false; }
      localStorage.setItem(PK, JSON.stringify(st));
    } catch (e) {}
  }

  /* ---------- course map: filter + ordering ---------- */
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
      drawMap();
    }
    applyMap();
  }
  function drawMap() {
    var bar = document.querySelector('.lnav-map'); if (!bar) return;
    bar.innerHTML = '<div class="lnav-row">' + GROUPS.map(function (g) { return '<button data-g="' + g[0] + '"' + (S.group === g[0] ? ' class="on"' : '') + '>' + g[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lnav-row lnav-sort"><span>排列</span><button data-sort="course"' + (S.sort === 'course' ? ' class="on"' : '') + '>上课顺序</button><button data-sort="chapter"' + (S.sort === 'chapter' ? ' class="on"' : '') + '>按章节</button></div>';
  }
  function applyMap() {
    var aside = document.querySelector('.lesson-index'); if (!aside) return;
    if (aside.getAttribute('data-lnav-sort') !== S.sort) aside.setAttribute('data-lnav-sort', S.sort);
    [].forEach.call(aside.querySelectorAll(':scope > button'), function (b) {
      var id = idFromLabel(b.textContent) || '';
      var hide = S.group !== 'all' && id.indexOf(S.group) !== 0 && !b.classList.contains('active');
      if (hide !== b.hasAttribute('data-lnav-hide')) { if (hide) b.setAttribute('data-lnav-hide', ''); else b.removeAttribute('data-lnav-hide'); }
      var o = SORT_CH.indexOf(id), want = S.sort === 'chapter' && o >= 0 ? String(o + 2) : '';
      if (b.style.order !== want) b.style.order = want;
    });
  }

  /* ---------- panel above the slide viewer ---------- */
  function ensure(sel, cls, place) {
    var n = document.querySelector(sel);
    if (!n) { n = document.createElement(cls[0]); n.className = cls[1]; place(n); }
    return n;
  }
  function panel() {
    var sheet = document.querySelector('.lesson-sheet'), room = document.querySelector('.slide-classroom');
    if (!sheet || !room) return null;
    var p = sheet.querySelector(':scope > .lnav');
    if (!p) {
      p = document.createElement('section'); p.className = 'lnav';
      sheet.insertBefore(p, room);
      p.addEventListener('click', onPanelClick);
    } else if (p.nextElementSibling !== room) sheet.insertBefore(p, room);
    return p;
  }
  function onPanelClick(e) {
    var t = e.target.closest('button,summary'); if (!t) return;
    if (t.dataset.go != null) { jump(+t.dataset.go); return; }
    if (t.dataset.k != null) { S.kind = S.kind === t.dataset.k ? '' : t.dataset.k; save(); refresh(true); return; }
    if (t.dataset.step) { stepKind(+t.dataset.step); return; }
    if (t.dataset.scene) { S.sceneHide[t.dataset.scene] = t.dataset.hidden !== '1'; save(); refresh(true); return; }
    if (t.dataset.tool === 'wide') { S.wide = !S.wide; save(); aids(); refresh(true); return; }
    if (t.dataset.tool === 'spot') { S.spot = !S.spot; save(); aids(); spotIdx = 0; spotApply(); refresh(true); return; }
    if (t.dataset.tool === 'tts') { speak(); return; }
    if (t.dataset.tool === 'quiz') { var l = activeLesson(), c = checkpoints(l)[cpAt(l, currentPage())]; QFORCE = cpKey(l, c); refresh(true); setTimeout(function () { var q = document.querySelector('.lquiz'); if (q) q.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); }
  }
  function stepKind(dir) {
    var l = activeLesson(), d = CACHE[l]; if (!d || !S.kind) return;
    var cur = currentPage(), idx = [];
    d.pages.forEach(function (pg, i) { if (pg.kind === S.kind) idx.push(i); });
    var t = dir > 0 ? idx.filter(function (i) { return i > cur; })[0] : idx.filter(function (i) { return i < cur; }).pop();
    if (t != null) jump(t);
  }
  function drawPanel(p, l, cur) {
    var d = CACHE[l], cps = checkpoints(l), ci = cpAt(l, cur), c = cps[ci], h = '';
    var inCp = cur - c.from0 + 1, cpLen = c.to0 - c.from0 + 1, left = c.to0 - cur;
    var hasQ = c.quiz && c.quiz.length;
    var prog = '第 ' + inCp + ' / ' + cpLen + ' 页' + (hasQ ? (left > 0 ? '，还差 ' + left + ' 页可做本关小测 🎯' : '，本关小测就在课件下方 🎯') : (left > 0 ? '' : '，本关读完 ✓'));
    var total = 0, done = 0; cps.forEach(function (x) { if (x.quiz && x.quiz.length) { total++; if (cpDone(x)) done++; } });
    h += '<div class="lnav-top"><div><small>' + CHN[l] + ' · ' + esc(c.sec) + ' · 关卡 ' + esc(c.id) + '</small><b>' + esc(c.title) + '</b><span>' + prog + '</span></div>' +
      '<em title="全书逐页位置">全书 ' + (cur + 1) + ' 页 · 小测 ' + done + '/' + total + ' 关</em></div>';
    h += '<div class="lnav-cps">' + cps.map(function (x, i) {
      var st = cpDone(x) ? ' done' : '';
      return '<button data-go="' + x.from0 + '" class="' + (i === ci ? 'on' : '') + st + '" title="' + esc(x.title) + ' · pp. ' + (x.from0 + 1) + '–' + (x.to0 + 1) + '">' + esc(x.id) + (cpDone(x) ? ' ✓' : '') + '</button>';
    }).join('') + '</div>';
    if (c.task) {
      var key = cpKey(l, c), first = cur === c.from0, hidden = S.sceneHide[key] !== undefined ? S.sceneHide[key] : !first;
      h += '<div class="lnav-scene blk' + (hidden ? ' closed' : '') + '"><button class="lnav-scene-t" data-scene="' + esc(key) + '" data-hidden="' + (hidden ? 1 : 0) + '">🎬 场景导学 · 关卡 ' + esc(c.id) + '<span>' + (hidden ? '展开 ＋' : '收起 −') + '</span></button>' +
        (hidden ? '' : '<div class="lnav-scene-b"><p><i>你的任务</i>' + md(c.task) + '</p><p class="q"><i>本关只答 1 个问题</i>' + md(c.question) + '</p>' + (c.analogy ? '<p><i>生活类比</i>' + md(c.analogy) + '</p>' : '') + '</div>') + '</div>';
    }
    h += '<div class="lnav-tools"><button data-tool="wide"' + (S.wide ? ' class="on"' : '') + '>护眼宽行距</button><button data-tool="spot"' + (S.spot ? ' class="on"' : '') + '>聚光灯</button><button data-tool="tts" class="' + (speaking ? 'on' : '') + '">' + (speaking ? '⏹ 停止朗读' : '🔊 朗读本页') + '</button>' +
      (hasQ ? '<button data-tool="quiz" class="go">🎯 本关小测（' + c.quiz.length + ' 题）</button>' : '') + '</div>';
    var si = 0; d.secs.forEach(function (s, k) { if (s.from <= cur) si = k; });
    h += '<details class="lnav-more"' + (S.kind ? ' open' : '') + '><summary>按小节 / 按页面类型跳转</summary>';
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
        list.map(function (x) { return '<button data-go="' + x[0] + '"' + (x[0] === cur ? ' class="on"' : '') + '><em>p.' + (x[0] + 1) + '</em>' + esc((x[1].title || '').replace(/\s+/g, ' ').slice(0, 60)) + '</button>'; }).join('') + '</div>';
    }
    h += '</details>';
    var keepOpen = p.querySelector('details.lnav-more') && p.querySelector('details.lnav-more').open;
    p.innerHTML = h;
    if (keepOpen) p.querySelector('details.lnav-more').open = true;
    var on = p.querySelector('.lnav-cps .on'), box = p.querySelector('.lnav-cps');
    if (on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - box.clientWidth / 2 + on.clientWidth / 2;
  }

  /* ---------- reader card inside the explanation column ---------- */
  function drawReader(l, cur) {
    var ex = document.querySelector('.slide-explanation'); if (!ex) return;
    var hit = cardFor(l, cur), old = ex.querySelector(':scope > .lread');
    var pg = CACHE[l] && CACHE[l].pages[cur], fig = pg && pg.figure;
    if (!hit && !fig) { if (old) old.remove(); if (ex.hasAttribute('data-study')) ex.removeAttribute('data-study'); if (ex.hasAttribute('data-fig')) ex.removeAttribute('data-fig'); return; }
    var key = l + '|' + (hit ? hit.from : 'f') + '|' + cur;
    if (old && old.getAttribute('data-k') === key) return;
    if (old) old.remove();
    var figBlk = fig ? '<div class="blk b-fig"><i>🖼 图和公式怎么读</i><p>' + md(fig) + '</p><small>图和公式原样保留在课件图里，点课件可放大对照着看。</small></div>' : '';
    if (!hit) {
      var nf = document.createElement('div'); nf.className = 'lread lfig'; nf.setAttribute('data-k', key); nf.innerHTML = figBlk;
      var mt = ex.querySelector(':scope > .slide-explanation-meta');
      if (mt && mt.nextSibling) ex.insertBefore(nf, mt.nextSibling); else ex.insertBefore(nf, ex.firstChild);
      if (ex.hasAttribute('data-study')) ex.removeAttribute('data-study');
      if (!ex.hasAttribute('data-fig')) ex.setAttribute('data-fig', '');
      spotApply(); return;
    }
    if (ex.hasAttribute('data-fig')) ex.removeAttribute('data-fig');
    var c = hit.c, h = '';
    h += '<div class="lread-h"><b>本页讲解</b><span>' + (hit.to > hit.from ? 'pp. ' + hit.from + '–' + hit.to + ' 合并讲 · 你在第 ' + (cur + 1) + ' 页' : '第 ' + (cur + 1) + ' 页') + '</span></div>';
    h += '<div class="blk b-one"><i>👀 一句话说人话</i><p>' + md(c.one) + '</p></div>';
    if (c.keys && c.keys.length) h += '<div class="blk b-keys"><i>📌 这页只记这 ' + c.keys.length + ' 件事</i><ol>' + c.keys.map(function (k) { return '<li>' + md(k) + '</li>'; }).join('') + '</ol></div>';
    if (c.cmp) h += '<div class="blk b-cmp"><i>⚖️ 易混对比</i><div>' + c.cmp.map(function (x, i) { return '<section class="s' + i + '"><b>' + md(x[0]) + '</b><p>' + md(x[1]) + '</p></section>'; }).join('') + '</div></div>';
    if (c.pit) h += '<div class="blk b-pit"><i>⚠️ 考场坑</i><p>' + md(c.pit) + '</p></div>';
    h += figBlk;
    h += '<p class="lread-f">🔍 想核对英文原句？下面的“原页文字逐段翻译”就是逐行对照，点开即可。</p>';
    var n = document.createElement('div'); n.className = 'lread'; n.setAttribute('data-k', key); n.innerHTML = h;
    var meta = ex.querySelector(':scope > .slide-explanation-meta');
    if (meta && meta.nextSibling) ex.insertBefore(n, meta.nextSibling); else ex.insertBefore(n, ex.firstChild);
    if (!ex.hasAttribute('data-study')) ex.setAttribute('data-study', '');
    var det = ex.querySelector('details.slide-translation'); if (det && det.open) det.open = false;
    spotApply();
  }

  /* ---------- checkpoint quiz below the slide viewer ---------- */
  function drawQuiz(l, cur) {
    var sheet = document.querySelector('.lesson-sheet'), room = document.querySelector('.slide-classroom'); if (!sheet || !room) return;
    var cps = checkpoints(l), c = cps[cpAt(l, cur)], key = cpKey(l, c);
    var show = c.quiz && c.quiz.length && (cur === c.to0 || QFORCE === key) && window.PRACTICE_DATA;
    var q = sheet.querySelector(':scope > .lquiz');
    if (!show) { if (q) q.remove(); return; }
    var sig = key + '|' + c.quiz.map(function (id) { return id + ':' + (A.ans[id] ? A.ans[id].k : ''); }).join(',');
    if (q && q.getAttribute('data-k') === sig) { if (q.previousElementSibling !== room) sheet.insertBefore(q, room.nextSibling); return; }
    if (!q) { q = document.createElement('section'); q.className = 'lquiz'; q.addEventListener('click', onQuizClick); }
    q.setAttribute('data-k', sig);
    var sum = 0, answered = 0;
    c.quiz.forEach(function (id) { var s = score(id); if (s != null) { sum += s; answered++; } });
    var h = '<div class="lquiz-h"><div><small>关卡 ' + esc(c.id) + ' · 随堂通关</small><b>🎯 ' + esc(c.title) + '</b></div><span>考场计分：答对 <b>+1</b> · 答错 <b>−⅓</b> · 留空 <b>0</b></span></div>';
    c.quiz.forEach(function (id, n) {
      var x = BY[id]; if (!x) return;
      var a = A.ans[id];
      h += '<div class="qq blk" data-q="' + id + '"><div class="qq-t"><em>第 ' + (n + 1) + ' 题</em><span class="src">' + ({ 'exam-photo': '真实考题', 'exam-style': '真题同型', mock: '模拟卷考点', official: '资料样题', generated: '衍生练习', scenario: '情境题' }[x.s] || '') + ' · 课件 p.' + x.p + '</span></div>' +
        '<p class="qq-q">' + esc(x.q) + '</p>' + (x.qz ? '<p class="qq-z">' + esc(x.qz) + '</p>' : '') + '<div class="qq-o">';
      x.o.forEach(function (o, k) {
        var cls = '';
        if (a) { if (k === x.a) cls = ' right'; else if (a.k === k) cls = ' wrong'; else cls = ' dim'; }
        h += '<button data-q="' + id + '" data-o="' + k + '" class="opt' + cls + '"' + (a ? ' disabled' : '') + '><b>' + L[k] + '</b><span>' + esc(o) + (x.oz && x.oz[k] ? '<small>' + esc(x.oz[k]) + '</small>' : '') + '</span></button>';
      });
      h += '</div>';
      if (!a) h += '<button class="skip" data-q="' + id + '" data-o="skip">🤷 考场先跳过（记 0 分）</button>';
      else {
        var s = score(id), ok = a.k === x.a;
        h += '<div class="qq-r ' + (a.k === 'skip' ? 'sk' : ok ? 'ok' : 'no') + '"><b>' + (a.k === 'skip' ? '留空 · 0 分' : ok ? '答对 · +1' : '答错 · −⅓') + '</b>' + (a.k === 'skip' ? '：没把握时留空不扣分。正确答案是 ' + L[x.a] + '。' : ok ? '' : '：正确答案是 ' + L[x.a] + '。已加入错题本。') + '</div>' +
          '<div class="qq-e"><i>四个选项逐一拆解</i><p>' + esc(x.e) + '</p></div>';
      }
      h += '</div>';
    });
    var next = cps[cps.indexOf(c) + 1];
    h += '<div class="lquiz-f"><span>' + (answered ? '本关得分 <b>' + fmtSum(sum) + '</b> / ' + c.quiz.length + (answered < c.quiz.length ? '（还剩 ' + (c.quiz.length - answered) + ' 题）' : ' ✓ 本关完成') : '做完会显示本关得分') + '</span>' +
      '<span>' + (answered ? '<button data-redo="1">↺ 重做本关</button>' : '') + (next ? '<button class="go" data-next="' + next.from0 + '">下一关 ' + esc(next.id) + ' →</button>' : '<button class="go" data-next="-1">本章完成 ✓</button>') + '</span></div>';
    q.innerHTML = h;
    if (q.previousElementSibling !== room) sheet.insertBefore(q, room.nextSibling);
    spotApply();
  }
  function onQuizClick(e) {
    var t = e.target.closest('button'); if (!t) return;
    var l = activeLesson(), c = checkpoints(l)[cpAt(l, currentPage())];
    if (t.dataset.o != null) {
      var id = t.dataset.q, x = BY[id]; if (!x || A.ans[id]) return;
      if (t.dataset.o === 'skip') A.ans[id] = { k: 'skip', t: Date.now() };
      else { var k = +t.dataset.o; A.ans[id] = { k: k, t: Date.now() }; record(id, k === x.a); }
      saveA(); refresh(true); return;
    }
    if (t.dataset.redo) { c.quiz.forEach(function (id) { delete A.ans[id]; }); saveA(); QFORCE = cpKey(l, c); refresh(true); return; }
    if (t.dataset.next != null) { QFORCE = null; if (+t.dataset.next >= 0) jump(+t.dataset.next); return; }
  }

  /* ---------- reading aids ---------- */
  function aids() {
    document.body.classList.toggle('lnav-wide', !!S.wide);
    document.body.classList.toggle('lnav-spot', !!S.spot);
  }
  var spotIdx = 0;
  function blocks() { return [].slice.call(document.querySelectorAll('.lnav-scene.blk:not(.closed), .lread .blk, .lquiz .qq')); }
  function spotApply() {
    var bs = blocks(); bs.forEach(function (b, i) { b.classList.toggle('lit', S.spot && i === spotIdx); });
  }
  document.addEventListener('keydown', function (e) {
    if (!S.spot) return;
    var tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var bs = blocks(); if (!bs.length) return;
    e.preventDefault();
    spotIdx = Math.max(0, Math.min(bs.length - 1, spotIdx + (e.key === 'ArrowDown' ? 1 : -1)));
    spotApply(); bs[spotIdx].scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  document.addEventListener('click', function (e) {
    if (!S.spot) return;
    var b = e.target.closest && e.target.closest('.lnav-scene.blk, .lread .blk, .lquiz .qq'); if (!b) return;
    var i = blocks().indexOf(b); if (i >= 0) { spotIdx = i; spotApply(); }
  });
  var speaking = false;
  function speak() {
    var syn = window.speechSynthesis;
    if (!syn) { alert('这个浏览器不支持朗读'); return; }
    if (speaking) { syn.cancel(); speaking = false; refresh(true); return; }
    var l = activeLesson(), cur = currentPage(), c = checkpoints(l)[cpAt(l, cur)], parts = [];
    if (c.task && cur === c.from0) parts.push('场景导学。你的任务：' + c.task, '本关只答一个问题：' + c.question, c.analogy ? '生活类比：' + c.analogy : '');
    var hit = cardFor(l, cur);
    if (hit) {
      parts.push('一句话说人话：' + plain(hit.c.one));
      (hit.c.keys || []).forEach(function (k, i) { parts.push('第' + (i + 1) + '点：' + plain(k)); });
      (hit.c.cmp || []).forEach(function (x) { parts.push(plain(x[0]) + '：' + plain(x[1])); });
      if (hit.c.pit) parts.push('考场坑：' + plain(hit.c.pit));
      var pf = CACHE[l] && CACHE[l].pages[cur]; if (pf && pf.figure) parts.push('图和公式怎么读：' + pf.figure);
    } else {
      var pg = CACHE[l] && CACHE[l].pages[cur];
      if (pg) parts.push(pg.figure ? '图和公式怎么读：' + pg.figure : '', pg.plain || '', String(pg.translation || '').replace(/\n+/g, '。'));
    }
    var qz = document.querySelector('.lquiz');
    if (qz) c.quiz.forEach(function (id, n) { var x = BY[id]; if (x && !A.ans[id]) parts.push('第' + (n + 1) + '题：' + (x.qz || x.q), x.oz ? x.oz.map(function (o, k) { return L[k] + '，' + o; }).join('。') : ''); });
    var u = new SpeechSynthesisUtterance(parts.filter(Boolean).join('。'));
    u.lang = 'zh-CN'; u.rate = 0.95;
    var v = (syn.getVoices() || []).filter(function (x) { return /zh/i.test(x.lang); })[0]; if (v) u.voice = v;
    u.onend = u.onerror = function () { speaking = false; refresh(true); };
    syn.cancel(); syn.speak(u); speaking = true; refresh(true);
  }

  /* ---------- main loop ---------- */
  var last = '';
  function refresh(force) {
    mapBar();
    var p = panel(); if (!p) { document.body.classList.remove('lnav-on'); return; }
    document.body.classList.add('lnav-on'); aids();
    var l = activeLesson(); if (!l) return;
    loadQuestions();
    if (!CACHE[l]) { load(l); if (!p.innerHTML) p.innerHTML = '<p class="lnav-load">正在准备本章关卡…</p>'; return; }
    var cur = currentPage();
    var c = checkpoints(l)[cpAt(l, cur)];
    if (QFORCE && QFORCE !== cpKey(l, c)) QFORCE = null;
    var key = [l, cur, S.kind, S.wide, S.spot, speaking, JSON.stringify(S.sceneHide), Object.keys(A.ans).length, !!window.PRACTICE_DATA].join('|');
    if (force || key !== last) { last = key; drawPanel(p, l, cur); }
    drawReader(l, cur);
    drawQuiz(l, cur);
    spotApply();
  }
  var t = 0;
  function tick() { clearTimeout(t); t = setTimeout(function () { refresh(false); }, 60); }
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var n = muts[i].target;
      if (n.closest && n.closest('.lnav, .lnav-map, .lread, .lquiz')) continue;
      tick(); return;
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'value'] });
  document.addEventListener('change', function (e) { if (e.target.closest && e.target.closest('.lesson-sheet')) tick(); }, true);
  document.addEventListener('click', function () { setTimeout(tick, 80); }, true);
})();

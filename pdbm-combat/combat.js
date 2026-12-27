/* PDBM combat stage — an add-on for the practice and wrong-answer pages.
   Only the feedback animation is new; questions, scoring and storage stay exactly as in the study site.
   Hooks used by app.js:  PDBM_COMBAT.place(anchorEl, q)  and  PDBM_COMBAT.answer(q, choice|null). */
(function () {
  'use strict'
  var PREF_KEY = 'pdbm-combat-pref'
  var pref = { fx: 'full', mute: false }
  try { var sp = JSON.parse(localStorage.getItem(PREF_KEY) || 'null'); if (sp) { pref.fx = sp.fx || 'full'; pref.mute = !!sp.mute } } catch (e) {}
  function savePref() { try { localStorage.setItem(PREF_KEY, JSON.stringify(pref)) } catch (e) {} }

  /* ---------- optional art / sound slots (relative to this page) ---------- */
  var ART = { hero: 'assets/combat/hunter.png', foe1: 'assets/combat/scout.png', foe2: 'assets/combat/knight.png', foe3: 'assets/combat/colossus.png' }
  var artOk = {}
  Object.keys(ART).forEach(function (k) { var im = new Image(); im.onload = function () { artOk[k] = ART[k]; if (root) render() }; im.src = ART[k] })

  /* ---------- sound: sfx/<name>.(mp3|ogg|wav) first, Web Audio synthesis as fallback ---------- */
  var files = {}, ctx = null
  ;['armor_break', 'slash', 'parry', 'hit', 'sheathe'].forEach(function (n) {
    var exts = ['mp3', 'ogg', 'wav'], i = 0
    ;(function next() {
      if (i >= exts.length) return
      var a = new Audio(); a.preload = 'auto'
      a.oncanplaythrough = function () { files[n] = a; a.oncanplaythrough = null }
      a.onerror = function () { i++; next() }
      a.src = 'sfx/' + n + '.' + exts[i]
    })()
  })
  function ac() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); return ctx }
  function tone(f, t, d, type, g, to) {
    var c = ac(), o = c.createOscillator(), v = c.createGain()
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d)
    v.gain.setValueAtTime(g || .06, t); v.gain.exponentialRampToValueAtTime(.0001, t + d)
    o.connect(v); v.connect(c.destination); o.start(t); o.stop(t + d + .02)
  }
  function noise(t, d, g, type, freq, q, to) {
    var c = ac(), n = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0)
    for (var i = 0; i < n; i++) x[i] = Math.random() * 2 - 1
    var s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain()
    s.buffer = b; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q || .8; if (to) f.frequency.exponentialRampToValueAtTime(to, t + d)
    v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + d)
    s.connect(f); f.connect(v); v.connect(c.destination); s.start(t); s.stop(t + d)
  }
  var SYNTH = {
    armor_break: function (t) { // bright metal partials + broadband burst + low thud
      [[2630, .05], [3920, .04], [5210, .03], [7340, .02]].forEach(function (p) { tone(p[0], t, .35, 'triangle', p[1]) })
      noise(t, .28, .22, 'highpass', 2500, .7); noise(t + .01, .4, .12, 'bandpass', 900, .6, 300); tone(70, t, .45, 'sine', .25, 38)
    },
    slash: function (t) { noise(t, .22, .14, 'bandpass', 1200, 1.2, 7000) },
    parry: function (t) { tone(1900, t, .25, 'square', .025); tone(2850, t, .3, 'triangle', .035); noise(t, .08, .12, 'highpass', 3500) },
    hit: function (t) { tone(90, t, .4, 'sine', .25, 40); noise(t, .2, .14, 'lowpass', 900) },
    sheathe: function (t) { noise(t, .35, .08, 'bandpass', 5000, 2, 1500); tone(1240, t + .32, .12, 'triangle', .04) },
  }
  function sfx(name, delay) {
    if (pref.mute || pref.fx === 'off') return
    delay = delay || 0
    try {
      if (files[name]) { setTimeout(function () { var a = files[name]; a.currentTime = 0; a.play()['catch'](function () {}) }, delay * 1000); return }
      SYNTH[name](ac().currentTime + delay)
    } catch (e) {}
  }

  /* ---------- original figures (SVG) ---------- */
  var RIM = 'rgba(169,203,214,.35)', ETCH = '#8C734B'
  function svg(vb, h, label, body) { var p = vb.split(' '), w = h * p[2] / p[3]; return '<svg viewBox="' + vb + '" height="' + h + '" width="' + Math.round(w) + '" role="img" aria-label="' + label + '">' + body + '</svg>' }
  function hunter(h) {
    return svg('0 0 220 240', h, '审题猎手',
      '<defs><linearGradient id="vg-cape" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A1E20"/><stop offset="1" stop-color="#140A0B"/></linearGradient>' +
      '<linearGradient id="vg-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6A7382"/><stop offset=".55" stop-color="#2B313C"/><stop offset="1" stop-color="#15181E"/></linearGradient>' +
      '<linearGradient id="vg-blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7F8C9B"/><stop offset=".5" stop-color="#F4F8FB"/><stop offset="1" stop-color="#B9C6D2"/></linearGradient>' +
      '<radialGradient id="vg-eye"><stop offset="0" stop-color="#E8F6FB"/><stop offset="1" stop-color="#7FB8CC" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse cx="96" cy="230" rx="62" ry="7" fill="#000" opacity=".55"/>' +
      '<g class="cb-sway"><path d="M74 72 C54 104 46 164 40 226 L84 220 L96 228 L118 222 C110 168 102 112 94 72 Z" fill="url(#vg-cape)"/><path d="M40 226 L52 214 L60 226 L70 212 L84 220" fill="none" stroke="#2A1112" stroke-width="2"/><path d="M74 72 C56 104 48 160 42 220" fill="none" stroke="' + RIM + '"/></g>' +
      '<g class="cb-breath"><path d="M80 152 L72 222 L88 226 L95 158 Z" fill="#13161C"/><path d="M100 152 L112 224 L128 224 L110 152 Z" fill="#1C2028" stroke="' + RIM + '" stroke-width=".8"/>' +
      '<path d="M68 222 L92 222 L92 230 L66 230 Z M108 222 L132 222 L134 230 L106 230 Z" fill="#0D0F13"/>' +
      '<path d="M72 78 Q92 68 112 78 L116 154 Q93 164 70 154 Z" fill="url(#vg-steel)" stroke="rgba(140,115,75,.7)"/><path d="M78 86 L108 140 M106 86 L80 140" stroke="#1A1D24" stroke-width="3" opacity=".7"/>' +
      '<rect x="70" y="142" width="47" height="8" fill="#2A2116" stroke="' + ETCH + '" stroke-width=".8"/><circle cx="93" cy="146" r="3" fill="' + ETCH + '"/>' +
      '<path d="M66 80 Q78 66 94 74 L90 94 Q74 96 64 88 Z" fill="url(#vg-steel)" stroke="' + RIM + '"/>' +
      '<path class="cb-sway2" d="M84 46 C70 48 62 58 58 70 C66 62 76 58 86 56 Z" fill="#2E2621"/><path class="cb-sway2" d="M86 64 C72 70 60 74 48 72 C58 80 74 80 90 72 Z" fill="#6E2629"/>' +
      '<path d="M80 36 Q94 20 108 36 L112 66 Q95 78 78 66 Z" fill="#15181D" stroke="' + RIM + '"/><path d="M86 44 Q95 38 104 46 L104 60 Q95 66 86 60 Z" fill="#050608"/>' +
      '<circle cx="99" cy="51" r="4" fill="url(#vg-eye)"/><path d="M97 51 h5" stroke="#DDF2F8" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M110 86 Q124 94 134 106 L128 114 Q116 104 106 98 Z" fill="url(#vg-steel)" stroke="' + RIM + '" stroke-width=".8"/><circle cx="132" cy="110" r="5" fill="#1C2028" stroke="' + ETCH + '" stroke-width=".8"/>' +
      '<path d="M134 107 L208 70 L212 76 L139 115 Z" fill="url(#vg-blade)"/><path d="M150 99 L204 73" stroke="#fff" stroke-width=".8" opacity=".75"/><path d="M125 98 L142 124" stroke="' + ETCH + '" stroke-width="4" stroke-linecap="round"/></g>')
  }
  function scout(h, armor) {
    return svg('0 0 200 240', h, '残骸斥候',
      '<defs><linearGradient id="rs-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38444A"/><stop offset="1" stop-color="#0C0F11"/></linearGradient><radialGradient id="rs-eye"><stop offset="0" stop-color="#FFD39A"/><stop offset="1" stop-color="#E9862A" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse cx="108" cy="230" rx="52" ry="6" fill="#000" opacity=".55"/><g class="cb-breath">' +
      '<path d="M74 92 Q104 62 134 82 Q156 124 144 172 L154 226 L128 210 L116 228 L100 208 L84 226 L78 190 Q56 142 74 92 Z" fill="url(#rs-body)" stroke="' + RIM + '" stroke-width=".8"/>' +
      '<path d="M96 100 L108 130 L100 156 M120 110 L114 140 L126 168" stroke="#E9862A" stroke-width="1.2" opacity=".7" fill="none"/>' +
      '<path d="M74 120 Q52 132 30 130 L24 124 Q46 122 70 108 Z" fill="#20272B" stroke="' + RIM + '" stroke-width=".8"/><path d="M30 130 L14 136 M28 126 L12 126 M30 122 L16 116" stroke="#B9C2C8" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M64 72 Q76 50 98 58 Q108 78 94 94 Q74 98 64 86 Z" fill="#1A2024" stroke="' + RIM + '" stroke-width=".8"/><circle cx="76" cy="75" r="7" fill="url(#rs-eye)"/><circle cx="76" cy="75" r="2" fill="#FFE2B8"/>' +
      (armor > 0 ? '<path d="M100 70 L132 76 L138 98 L108 102 Z" fill="#8E97A2" stroke="#1A1D22"/><path d="M112 74 L118 88 L114 100" stroke="#2A2F36" stroke-width="1.2" fill="none"/>' : '') + '</g>')
  }
  function knight(h, armor) {
    return svg('0 0 220 240', h, '铁誓重骑',
      '<defs><linearGradient id="ik-steel" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7A8291"/><stop offset=".5" stop-color="#333A46"/><stop offset="1" stop-color="#14171D"/></linearGradient><linearGradient id="ik-shield" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5B4A33"/><stop offset="1" stop-color="#1D1810"/></linearGradient></defs>' +
      '<ellipse cx="118" cy="230" rx="66" ry="7" fill="#000" opacity=".55"/><g class="cb-breath">' +
      '<path d="M110 154 L100 224 L120 226 L128 160 Z M136 154 L146 224 L166 224 L150 154 Z" fill="#171A21" stroke="' + RIM + '" stroke-width=".8"/><path d="M96 222 L124 222 L124 232 L92 232 Z M142 222 L170 222 L172 232 L140 232 Z" fill="#0D0F13"/>' +
      '<path d="M96 74 Q130 58 164 74 L170 158 Q130 172 92 158 Z" fill="url(#ik-steel)" stroke="rgba(140,115,75,.7)"/><path d="M130 80 L130 156" stroke="#1A1D24" stroke-width="2" opacity=".6"/><rect x="94" y="146" width="76" height="9" fill="#2A2116" stroke="' + ETCH + '" stroke-width=".8"/>' +
      '<path d="M110 30 Q130 18 150 30 L152 70 Q130 80 108 70 Z" fill="url(#ik-steel)" stroke="' + RIM + '"/><path d="M112 48 L148 48" stroke="#050608" stroke-width="5"/><path d="M116 48 L130 48" stroke="#E9A24A" stroke-width="1.6" opacity=".9"/><path d="M130 18 L130 8 M130 8 Q140 10 146 4" stroke="' + ETCH + '" stroke-width="2" fill="none"/>' +
      (armor > 1 ? '<path d="M150 62 Q178 54 192 76 L186 104 Q166 104 152 94 Z" fill="url(#ik-steel)" stroke="' + RIM + '" stroke-width="1.2"/>' : '') +
      (armor > 0 ? '<path d="M110 62 Q82 54 68 76 L74 104 Q94 104 108 94 Z" fill="url(#ik-steel)" stroke="' + RIM + '" stroke-width="1.2"/>' : '') +
      '<path d="M28 92 L86 86 L90 198 L58 220 L26 198 Z" fill="url(#ik-shield)" stroke="' + ETCH + '" stroke-width="1.4"/><path d="M58 104 L58 196 M36 140 L80 136" stroke="' + ETCH + '" stroke-width="2" opacity=".8"/><circle cx="58" cy="138" r="9" fill="none" stroke="' + ETCH + '" stroke-width="1.6"/><path d="M28 92 L86 86" stroke="' + RIM + '"/></g>')
  }
  function colossus(h, armor, charging) {
    return svg('0 0 260 260', h, '巨像裁决者',
      '<defs><linearGradient id="ca-steel" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6B6F7A"/><stop offset=".5" stop-color="#2A2C33"/><stop offset="1" stop-color="#0F1014"/></linearGradient>' +
      '<linearGradient id="ca-plate" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B9A27A"/><stop offset=".5" stop-color="#5A4A30"/><stop offset="1" stop-color="#1E180F"/></linearGradient>' +
      '<radialGradient id="ca-core"><stop offset="0" stop-color="#FFB199"/><stop offset=".45" stop-color="#D2382A"/><stop offset="1" stop-color="#D2382A" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="ca-sword" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8EDF2"/><stop offset="1" stop-color="#4E5660"/></linearGradient></defs>' +
      '<ellipse cx="140" cy="250" rx="90" ry="8" fill="#000" opacity=".6"/><circle cx="146" cy="40" r="30" fill="none" stroke="' + ETCH + '" stroke-width="2" opacity=".6"/><path d="M146 6 L150 18 M118 20 L128 28 M174 20 L164 28" stroke="' + ETCH + '" stroke-width="2" opacity=".7"/>' +
      '<g class="cb-breath"><path d="M118 166 L104 244 L130 246 L140 172 Z M156 166 L166 244 L194 244 L176 166 Z" fill="#14151A" stroke="' + RIM + '" stroke-width=".8"/>' +
      '<path d="M96 70 Q146 48 198 70 L206 172 Q146 192 88 172 Z" fill="url(#ca-steel)" stroke="rgba(140,115,75,.7)"/><circle cx="146" cy="118" r="' + (charging ? 30 : 22) + '" fill="url(#ca-core)" class="cb-core"/>' +
      (armor > 2 ? '<path d="M112 86 L180 86 L174 150 L146 162 L118 150 Z" fill="url(#ca-plate)" stroke="#120E08" stroke-width="1.2"/><path d="M146 92 L146 152 M124 110 L168 110" stroke="#2A2014" stroke-width="2"/>' : '') +
      '<path d="M124 30 Q146 16 168 30 L170 68 Q146 82 122 68 Z" fill="url(#ca-steel)" stroke="' + RIM + '"/><path d="M128 48 L142 52 M164 48 L150 52" stroke="#FF5A44" stroke-width="2.4" stroke-linecap="round"/>' +
      (armor > 1 ? '<path d="M190 62 Q226 52 240 82 L232 118 Q206 118 190 104 Z" fill="url(#ca-plate)" stroke="#120E08" stroke-width="1.2"/>' : '') +
      (armor > 0 ? '<path d="M102 62 Q66 52 52 82 L60 118 Q86 118 102 104 Z" fill="url(#ca-plate)" stroke="#120E08" stroke-width="1.2"/>' : '') +
      '<path d="M96 100 Q70 118 60 150 L74 156 Q86 130 104 118 Z" fill="url(#ca-steel)" stroke="' + RIM + '" stroke-width=".8"/><rect x="56" y="140" width="22" height="10" fill="' + ETCH + '"/>' +
      '<path d="M60 150 L48 244 L58 248 L76 152 Z" fill="url(#ca-sword)"/><path d="M67 40 L60 150 L74 150 Z" fill="url(#ca-sword)" opacity=".9"/><path d="M66 46 L64 140" stroke="#fff" stroke-width=".8" opacity=".6"/></g>')
  }
  var FOES = {
    1: { name: 'RIFT SCOUT', title: '残骸斥候', plates: 1, h: 120, draw: scout },
    2: { name: 'IRONOATH KNIGHT', title: '铁誓重骑', plates: 2, h: 132, draw: knight },
    3: { name: 'COLOSSUS ARBITER', title: '巨像裁决者', plates: 3, h: 150, draw: colossus },
  }
  // difficulty comes from the question's own source label in the study site
  function tierOf(q) { return q.src === '中文概念速测' ? 1 : q.src === '练习变形' ? 3 : 2 }

  /* ---------- state ---------- */
  var st = { hp: 5, hpMax: 5, guard: 2, guardMax: 2, combo: 0, tier: 2, armor: 2, foeHits: 0, kos: 0, log: '', bad: false }
  function spawn(t) { st.tier = t; st.armor = FOES[t].plates; st.foeHits = 0 }
  function foeMax() { return FOES[st.tier].plates + 1 }   // plates + one finishing blow
  spawn(2)

  function mistakeType(q, choice) {
    var t = q.q
    if (/\b(NOT|not|except|EXCEPT|only|at least|at most|exactly|every|each|all|ALL|ANY|never|without|incorrect|false)\b|不|至少|至多|只|每|所有|错误/.test(t)) return '漏看约束'
    if (/\d\s*\.\.\s*[N\d*]|[01]:[NM1]|[NM]:[NM]|\b\d+\b/.test(t)) return '边界算错'
    if (q.src === '练习变形') return '推导漏步'
    return '概念混淆'
  }
  function shortNote(q, choice) {
    var on = (window.PDBM.on || {})[q.id]; if (!on || choice == null || !on[choice]) return ''
    var s = String(on[choice]).replace(/^[✗✓]\s*/, '').replace(/\*\*/g, '')
    return s.length > 42 ? s.slice(0, 42) + '…' : s
  }

  /* ---------- DOM ---------- */
  var root = null, anchorQ = null, busy = 0
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
  function gauge(name, hp, max, plates, platesMax, poise, right, color) {
    var side = right ? 'right:0' : 'left:0'
    var p = ''; for (var i = 0; i < platesMax; i++) p += '<span class="' + (i < plates ? '' : 'cb-gone') + '"></span>'
    return '<div class="cb-gauge' + (right ? ' cb-r' : '') + '"><div class="cb-gname"><span>' + name + '</span><small>' + hp + '/' + max + '</small></div>' +
      '<div class="cb-g"><i style="' + side + ';width:' + (max ? hp / max * 100 : 0) + '%;background:' + color + '"></i></div>' +
      '<div class="cb-plates">' + p + '</div><div class="cb-g cb-thin"><i style="' + side + ';width:' + poise + '%"></i></div></div>'
  }
  function render() {
    if (!root) return
    if (pref.fx === 'off') {
      root.className = 'cb-root cb-offbar'
      root.innerHTML = '<button type="button" class="cb-mini" data-cb="full">⚔ 打开战斗动画</button>'
      bind(); return
    }
    var f = FOES[st.tier], heroPoise = ((st.combo % 3) || (st.combo ? 3 : 0)) / 3 * 100
    var foeHp = foeMax() - st.foeHits, breakReady = st.armor === 0 && foeHp > 0
    var heroArt = artOk.hero ? '<img src="' + artOk.hero + '" height="140" alt="审题猎手">' : hunter(140)
    var foeArt = artOk['foe' + st.tier] ? '<img src="' + artOk['foe' + st.tier] + '" height="' + f.h + '" alt="' + f.title + '">' : f.draw(f.h, st.armor, false)
    root.className = 'cb-root' + (pref.fx === 'lite' ? ' cb-lite' : '') + (st.tier === 3 ? ' cb-boss' : '')
    var tools = '<div class="cb-tools"><button type="button" data-cb="' + (pref.fx === 'full' ? 'lite' : 'full') + '">' + (pref.fx === 'full' ? '精简' : '完整') + '</button><button type="button" data-cb="mute">' + (pref.mute ? '🔇' : '🔊') + '</button><button type="button" data-cb="off" title="关闭战斗动画">✕</button></div>'
    root.innerHTML =
      '<div class="cb-hud">' + gauge('猎手', st.hp, st.hpMax, st.guard, st.guardMax, heroPoise, false, 'linear-gradient(90deg,#2d5a4a,#6FB39A)') +
      '<div class="cb-vs' + (breakReady ? ' cb-brk' : '') + '">' + (breakReady ? 'BREAK' : 'VS') + '</div>' +
      gauge(f.title, foeHp, foeMax(), st.armor, f.plates, breakReady ? 100 : st.foeHits / foeMax() * 100, true, st.tier === 3 ? 'linear-gradient(270deg,#5a1b14,#C8463A)' : 'linear-gradient(270deg,#5a4214,#D9A441)') + '</div>' +
      '<div class="cb-stage"><div class="cb-fog"></div>' + (pref.fx === 'full' ? '<i class="cb-ember" style="left:12%"></i><i class="cb-ember" style="left:38%;animation-delay:1.7s"></i><i class="cb-ember" style="left:64%;animation-delay:3.1s"></i><i class="cb-ember" style="left:86%;animation-delay:.9s"></i>' : '') +
      '<div class="cb-ground"></div><div class="cb-fx"></div><div class="cb-f cb-hero">' + heroArt + '</div><div class="cb-f cb-foe' + (foeHp <= 0 ? ' cb-down' : '') + '">' + foeArt + '</div></div>' +
      '<div class="cb-log' + (st.bad ? ' cb-bad' : '') + '"><b>战报</b><span>' + (st.log || (f.title + ' 挡在路上 · 答对出刀，答错挨打')) + '</span>' + (st.kos ? '<em>击倒 ×' + st.kos + '</em>' : '') + tools + '</div>'
    bind()
  }
  function bind() {
    Array.prototype.forEach.call(root.querySelectorAll('[data-cb]'), function (b) {
      b.onclick = function () { var v = b.getAttribute('data-cb'); if (v === 'mute') pref.mute = !pref.mute; else pref.fx = v; savePref(); render() }
    })
  }
  function place(anchor, q) {
    if (!anchor) return
    if (!root) root = el('section', 'cb-root')
    root.setAttribute('aria-label', '答题战斗动画')
    var t = tierOf(q)
    if (anchorQ !== q.id) { anchorQ = q.id; if (t !== st.tier || st.foeHits >= foeMax()) { spawn(t); st.log = FOES[t].title + ' 登场'; st.bad = false } }
    anchor.appendChild(root)
    if (!busy) render()
  }

  /* ---------- animations ---------- */
  function play(cls, ms) {
    var stage = root.querySelector('.cb-stage'); if (!stage) return
    stage.classList.remove('a-strike', 'a-exec', 'a-block', 'a-hurt'); void stage.offsetWidth; stage.classList.add(cls)
  }
  function burst(kind, text, crit) {
    var fx = root.querySelector('.cb-fx'); if (!fx) return
    var h = ''
    if (kind === 'strike' || kind === 'exec' || kind === 'break') {
      h += '<i class="cb-trail' + (crit || kind !== 'strike' ? ' cb-gold' : '') + '"></i>' + (crit || kind === 'exec' ? '<i class="cb-trail cb-gold cb-x2"></i>' : '')
      h += '<div class="cb-dmg' + (crit ? ' cb-gold' : '') + '">' + text + '</div>'
    }
    if ((kind === 'break' || kind === 'exec') && pref.fx === 'full') {
      for (var i = 0; i < 11; i++) h += '<i class="cb-shard" style="--w:' + (6 + i % 3 * 4) + 'px;--dx:' + (24 + i * 37 % 96) + 'px;--dy:' + (-70 + i * 23 % 110) + 'px;--r:' + (i * 97 % 360) + 'deg"></i>'
      for (var j = 0; j < 7; j++) h += '<i class="cb-spark" style="--a:' + (-80 + j * 26) + 'deg;--d:' + (.17 + j % 3 * .03) + 's;left:58%"></i>'
    }
    if (kind === 'block') { for (var k2 = 0; k2 < 6; k2++) h += '<i class="cb-spark" style="--a:' + (-80 + k2 * 30) + 'deg;--d:.42s;left:42%"></i>'; h += '<div class="cb-dmg cb-l">格挡</div><i class="cb-flash"></i>' }
    if (kind === 'hurt') h += '<div class="cb-dmg cb-l cb-red">−HP</div><i class="cb-flash"></i>'
    if (kind === 'exec') h += '<div class="cb-seal">' + (text.indexOf('K.O') >= 0 ? 'K.O.' : 'BREAK') + '</div>'
    fx.innerHTML = h
    if (kind === 'hurt' && pref.fx === 'full') { var e = el('div', 'cb-edge'); document.body.appendChild(e); setTimeout(function () { e.remove() }, 700) }
  }
  function answer(q, choice) {
    if (!root || !document.body.contains(root) || anchorQ !== q.id || pref.fx === 'off') return
    var ok = choice === q.a
    clearTimeout(busy)
    if (ok) {
      st.combo++
      var crit = st.combo >= 3, dmg = crit ? 200 : 100
      if (st.combo % 3 === 0 && st.guard < st.guardMax) st.guard++
      var kind
      if (st.armor > 0) { st.armor--; st.foeHits++; kind = 'break'; st.log = '碎甲！' + FOES[st.tier].title + ' 护甲 −1' + (crit ? ' · 连斩 ×' + st.combo : '') }
      else { st.foeHits = foeMax(); st.kos++; kind = 'exec'; st.log = '架势崩溃 · 处决 ' + FOES[st.tier].title }
      st.bad = false
      render(); play(kind === 'exec' ? 'a-exec' : 'a-strike'); burst(kind, (crit ? 'CRITICAL ' : '') + '−' + dmg + (kind === 'exec' ? ' · K.O.' : ''), crit)
      sfx('slash', .05); sfx('armor_break', .17); if (kind === 'exec') sfx('sheathe', .6)
    } else {
      st.combo = 0
      var type = choice == null ? '放弃作答' : mistakeType(q, choice), note = shortNote(q, choice)
      if (st.guard > 0) { st.guard--; st.log = '格挡住了重击 · ' + type + (note ? '：' + note : ''); render(); play('a-block'); burst('block'); sfx('parry', .42) }
      else {
        st.hp = Math.max(0, st.hp - 1); st.log = '被重击 −HP · ' + type + (note ? '：' + note : '')
        render(); play('a-hurt'); burst('hurt'); sfx('hit', .42)
        if (st.hp === 0) busy = setTimeout(function () { st.hp = st.hpMax; st.guard = st.guardMax; st.log = '猎手倒下后重新站起，血量已回满'; busy = 0; render() }, 1600)
      }
      st.bad = true
    }
  }
  window.PDBM_COMBAT = { place: place, answer: answer, pref: pref }
})()

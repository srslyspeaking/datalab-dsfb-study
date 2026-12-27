/* Cloud sync for every study page on this site (Data+Lab, PDBM, PDBM combat, PDBM ARCADE).
 *
 * All pages here keep their progress in this site's localStorage. This script copies all of it into ONE secret
 * GitHub Gist on the owner's own GitHub account, and brings it back on other devices.
 * - The GitHub token is kept only in this browser (key "pdbm-sync-token") and is never uploaded.
 * - Changes are merged three-way against the last synced copy, so two devices can both make progress.
 * - The ARCADE save gets a field-by-field merge (answers, notes, wrong-question queue, food, scores).
 * No third-party code, no other server: the browser talks to api.github.com directly.
 */
(function () {
  'use strict'
  if (window.PDBMSync) return
  var API = 'https://api.github.com'
  var FILE = 'pdbm-study-sync.json'
  var K_TOKEN = 'pdbm-sync-token', K_META = 'pdbm-sync-meta', K_BASE = 'pdbm-sync-base'
  var ARCADE = 'pdbm-arcade-v1'
  var isOwn = function (k) { return k.indexOf('pdbm-sync-') === 0 }
  var CUR = document.currentScript

  var ls = {
    get: function (k) { try { return localStorage.getItem(k) } catch (e) { return null } },
    set: function (k, v) { try { localStorage.setItem(k, v); return true } catch (e) { return false } },
    del: function (k) { try { localStorage.removeItem(k) } catch (e) { /* ignore */ } },
  }
  var parse = function (s, d) { try { return s == null ? d : JSON.parse(s) } catch (e) { return d } }
  function snapshot() {
    var o = {}
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k != null && !isOwn(k)) o[k] = localStorage.getItem(k) } } catch (e) { /* storage unavailable */ }
    return o
  }
  var stable = function (o) { var ks = Object.keys(o).sort(), r = {}; ks.forEach(function (k) { r[k] = o[k] }); return JSON.stringify(r) }

  var meta = parse(ls.get(K_META), {}) || {}
  if (!meta.device) { meta.device = deviceName() + ' · ' + Math.random().toString(36).slice(2, 6); saveMeta() }
  function saveMeta() { ls.set(K_META, JSON.stringify(meta)) }
  function deviceName() {
    var u = navigator.userAgent || ''
    return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Browser'
  }

  /* ---------- status ---------- */
  var state = { phase: ls.get(K_TOKEN) ? 'idle' : 'off', error: '', lastSync: meta.lastSync || 0, login: meta.login || '', gistId: meta.gistId || '', remoteDevice: meta.remoteDevice || '' }
  var subs = []
  function set(p) { for (var k in p) state[k] = p[k]; subs.forEach(function (f) { try { f(status()) } catch (e) { /* ignore */ } }) }
  function status() { var o = {}; for (var k in state) o[k] = state[k]; o.connected = !!ls.get(K_TOKEN); o.device = meta.device; return o }

  /* ---------- GitHub ---------- */
  function gh(path, opt) {
    opt = opt || {}
    var token = ls.get(K_TOKEN)
    var h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
    if (token) h.Authorization = 'Bearer ' + token
    if (opt.body) h['Content-Type'] = 'application/json'
    return fetch(API + path, { method: opt.method || 'GET', headers: h, body: opt.body, keepalive: !!opt.keepalive, cache: 'no-store' }).then(function (r) {
      if (r.status === 401) throw new Error('令牌无效或已过期（401）')
      if (r.status === 403 || r.status === 404) return r.json().catch(function () { return {} }).then(function (j) { throw new Error((j && j.message) || ('GitHub ' + r.status)) })
      if (!r.ok) throw new Error('GitHub ' + r.status)
      return r.status === 204 ? {} : r.json()
    })
  }
  function findGist() {
    var page = 1
    function next() {
      return gh('/gists?per_page=100&page=' + page).then(function (list) {
        for (var i = 0; i < list.length; i++) if (list[i].files && list[i].files[FILE]) return list[i].id
        if (list.length === 100 && page < 5) { page++; return next() }
        return ''
      })
    }
    return next()
  }
  function readRemote() {
    return gh('/gists/' + state.gistId).then(function (g) {
      var f = g.files && g.files[FILE]
      if (!f) return null
      if (!f.truncated) return parse(f.content, null)
      return fetch(f.raw_url, { cache: 'no-store' }).then(function (r) { return r.text() }).then(function (t) { return parse(t, null) })
    })
  }
  function writeRemote(data, keepalive) {
    var body = JSON.stringify({ app: 'srslyspeaking-study-sync', v: 1, updatedAt: Date.now(), device: meta.device, data: data })
    var payload = JSON.stringify({ files: (function () { var f = {}; f[FILE] = { content: body }; return f })() })
    if (!state.gistId) {
      return gh('/gists', { method: 'POST', body: JSON.stringify({ description: 'PDBM / Data+Lab study progress (synced by the study site)', public: false, files: JSON.parse(payload).files }) })
        .then(function (g) { state.gistId = g.id; meta.gistId = g.id; saveMeta() })
    }
    return gh('/gists/' + state.gistId, { method: 'PATCH', body: payload, keepalive: keepalive && payload.length < 60000 })
  }

  /* ---------- merging ---------- */
  var isObj = function (x) { return x && typeof x === 'object' && !Array.isArray(x) }
  // three-way merge of plain objects: a value changed on only one side wins; changed on both → this device wins.
  // Without a common base (a device connecting for the first time) the cloud wins, so fresh defaults never overwrite real settings.
  function merge3obj(l, r, b) {
    var same = function (x, y) { return JSON.stringify(x) === JSON.stringify(y) }
    if (same(l, r)) return l
    if (b !== undefined && same(l, b)) return r
    if (b !== undefined && same(r, b)) return l
    if (isObj(l) && isObj(r)) {
      var o = {}, k, keys = {}
      for (k in l) keys[k] = 1; for (k in r) keys[k] = 1
      for (k in keys) {
        var v = !(k in l) ? (b && isObj(b) && k in b ? undefined : r[k]) : !(k in r) ? (b && isObj(b) && k in b ? undefined : l[k]) : merge3obj(l[k], r[k], isObj(b) ? b[k] : undefined)
        if (v !== undefined) o[k] = v
      }
      return o
    }
    return b === undefined ? r : l
  }
  // records keyed by id that carry a time: newer wins; a record deleted on one side stays deleted if the other side left it untouched
  function mergeMap(l, r, b, timeOf) {
    l = l || {}; r = r || {}; b = b || {}
    var o = {}, ids = {}, k
    for (k in l) ids[k] = 1; for (k in r) ids[k] = 1
    for (k in ids) {
      var a = l[k], c = r[k], base = b[k], same = function (x, y) { return JSON.stringify(x) === JSON.stringify(y) }
      if (a === undefined) { if (!(base !== undefined && same(c, base))) o[k] = c; continue }
      if (c === undefined) { if (!(base !== undefined && same(a, base))) o[k] = a; continue }
      o[k] = (timeOf(c) || 0) > (timeOf(a) || 0) ? c : a
    }
    return o
  }
  // counters (score, food): both devices' gains add up; without a common base we can't tell, so take the larger
  var add3 = function (l, r, b, hasBase) { l = +l || 0; r = +r || 0; b = +b || 0; return hasBase && l >= b && r >= b ? l + r - b : Math.max(l, r) }
  function mergeArcade(ls_, rs_, bs_) {
    var l = parse(ls_, null), r = parse(rs_, null), b = parse(bs_, {}) || {}, hasBase = isObj(b) && Object.keys(b).length > 0
    if (!isObj(l)) return rs_; if (!isObj(r)) return ls_
    var o = merge3obj(l, r, hasBase ? b : undefined) // settings etc.
    o.score = add3(l.score, r.score, b.score, hasBase)
    o.bestCombo = Math.max(l.bestCombo || 0, r.bestCombo || 0)
    if (l.hp && r.hp) o.hp = l.hp.day === r.hp.day ? { day: l.hp.day, value: Math.min(l.hp.value, r.hp.value) } : (l.hp.day > r.hp.day ? l.hp : r.hp)
    o.coins = Array.from(new Set([].concat(l.coins || [], r.coins || [])))
    o.stats = mergeMap(l.stats, r.stats, b.stats, function (s) { return s && s.at })
    var statAt = function (side, q) { return (side.stats && side.stats[q] && side.stats[q].at) || 0 }
    var gy = {}, q
    var gl = l.graveyard || {}, gr = r.graveyard || {}
    for (q in gl) if (!gr[q]) { if (statAt(l, q) >= statAt(r, q)) gy[q] = gl[q] } else gy[q] = statAt(r, q) > statAt(l, q) ? gr[q] : gl[q]
    for (q in gr) if (!gl[q] && statAt(r, q) >= statAt(l, q)) gy[q] = gr[q]
    o.graveyard = gy
    o.favorites = Array.from(new Set([].concat(l.favorites || [], r.favorites || [])))
    o.sqlSolved = {}; [r.sqlSolved || {}, l.sqlSolved || {}].forEach(function (m) { for (var k in m) o.sqlSolved[k] = Math.min(o.sqlSolved[k] || Infinity, m[k]) })
    o.best = {}; [r.best || {}, l.best || {}].forEach(function (m) { for (var k in m) o.best[k] = Math.max(o.best[k] || 0, m[k]) })
    var runs = {}; [].concat(l.bossRuns || [], r.bossRuns || []).forEach(function (x) { runs[x.at] = x })
    o.bossRuns = Object.keys(runs).map(function (k) { return runs[k] }).sort(function (a, c) { return c.at - a.at }).slice(0, 30)
    o.pantry = {}; var ids = {}, k
    for (k in l.pantry || {}) ids[k] = 1; for (k in r.pantry || {}) ids[k] = 1
    for (k in ids) o.pantry[k] = add3((l.pantry || {})[k], (r.pantry || {})[k], (b.pantry || {})[k], hasBase)
    o.notes = mergeMap(l.notes, r.notes, b.notes, function (n) { return n && n.at })
    // gold and shields are earned and spent: add up both devices' changes since the last sync
    var delta = function (k, lo, hi) { var x = hasBase ? (+b[k] || 0) + ((+l[k] || 0) - (+b[k] || 0)) + ((+r[k] || 0) - (+b[k] || 0)) : Math.max(+l[k] || 0, +r[k] || 0); return Math.max(lo, Math.min(hi, x)) }
    if ('gold' in l || 'gold' in r) o.gold = delta('gold', 0, 1e9)
    if ('shield' in l || 'shield' in r) o.shield = delta('shield', 0, 3)
    return JSON.stringify(o)
  }
  function merge3(L, R, B) {
    var M = {}, keys = {}, k
    for (k in L) keys[k] = 1; for (k in R) keys[k] = 1
    for (k in keys) {
      var l = L[k], r = R[k], b = B[k]
      if (l === r) M[k] = l
      else if (l === b) M[k] = r            // only the cloud changed
      else if (r === b) M[k] = l            // only this device changed
      else if (l === undefined) M[k] = r
      else if (r === undefined) M[k] = l
      else if (k === ARCADE) M[k] = mergeArcade(l, r, b)
      else { var pl = parse(l, null), pr = parse(r, null), pb = parse(b, undefined); M[k] = isObj(pl) && isObj(pr) ? JSON.stringify(merge3obj(pl, pr, b === undefined ? undefined : pb)) : (b === undefined ? r : l) }
      if (M[k] === undefined) delete M[k]
    }
    return M
  }

  /* ---------- sync ---------- */
  var busy = null, lastLocal = stable(snapshot()), pushTimer = 0, appliedListeners = [], booted = false
  function sync(opt) {
    opt = opt || {}
    if (!ls.get(K_TOKEN)) return Promise.resolve(false)
    if (busy) return busy.then(function () { return sync(opt) })
    if (!navigator.onLine) { set({ phase: 'offline' }); return Promise.resolve(false) }
    set({ phase: 'syncing', error: '' })
    busy = (state.gistId ? Promise.resolve(state.gistId) : findGist().then(function (id) { state.gistId = id; meta.gistId = id; saveMeta(); return id }))
      .then(function () { return state.gistId ? readRemote() : null })
      .then(function (remote) {
        var L = snapshot(), B = parse(ls.get(K_BASE), {}) || {}
        var R = remote && isObj(remote.data) ? remote.data : null
        var M = opt.mode === 'push' || !R ? L : opt.mode === 'pull' ? R : merge3(L, R, B)
        var changed = []
        Object.keys(M).forEach(function (k) { if (M[k] !== L[k]) { ls.set(k, M[k]); changed.push(k) } })
        if (opt.mode === 'pull') Object.keys(L).forEach(function (k) { if (!(k in M)) { ls.del(k); changed.push(k) } })
        var needPush = !R || stable(M) !== stable(R)
        return (needPush ? writeRemote(M, opt.keepalive) : Promise.resolve()).then(function () {
          ls.set(K_BASE, JSON.stringify(M))
          lastLocal = stable(snapshot())
          meta.lastSync = Date.now(); meta.remoteDevice = remote ? remote.device : meta.device; saveMeta()
          set({ phase: 'idle', lastSync: meta.lastSync, remoteDevice: meta.remoteDevice, gistId: state.gistId })
          if (changed.length) appliedListeners.forEach(function (f) { try { f(changed) } catch (e) { /* ignore */ } })
          return changed.length > 0
        })
      })
      .catch(function (e) { set({ phase: 'error', error: String((e && e.message) || e) }); return false })
      .then(function (x) { busy = null; return x })
    return busy
  }
  function schedulePush() { clearTimeout(pushTimer); pushTimer = setTimeout(function () { sync() }, 5000) }
  setInterval(function () {
    if (!ls.get(K_TOKEN) || busy) return
    var now = stable(snapshot())
    if (now !== lastLocal) { lastLocal = now; schedulePush() }
  }, 3000)
  var lastPull = 0
  function pullSoon() { if (!ls.get(K_TOKEN) || Date.now() - lastPull < 30000) return; lastPull = Date.now(); sync() }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { if (ls.get(K_TOKEN) && stable(snapshot()) !== (ls.get(K_BASE) ? stable(parse(ls.get(K_BASE), {})) : '')) sync({ keepalive: true }) }
    else pullSoon()
  })
  window.addEventListener('online', function () { sync() })

  function connect(token) {
    token = String(token || '').trim()
    if (!token) return Promise.reject(new Error('请先粘贴令牌'))
    ls.set(K_TOKEN, token)
    set({ phase: 'syncing', error: '' })
    return gh('/user').then(function (u) {
      meta.login = u.login; state.login = u.login
      meta.gistId = ''; state.gistId = ''; ls.del(K_BASE); saveMeta()
      return sync()
    }).then(function (ch) { return ch }, function (e) { ls.del(K_TOKEN); set({ phase: 'off', error: String(e.message || e) }); throw e })
  }
  function disconnect() { ls.del(K_TOKEN); ls.del(K_BASE); meta.gistId = ''; meta.login = ''; saveMeta(); set({ phase: 'off', error: '', gistId: '', login: '' }) }

  // First pull when a page opens. A page that already read its data reloads once if the cloud brought something new.
  var ready = new Promise(function (res) {
    if (!ls.get(K_TOKEN)) return res(false)
    var done = false, t = setTimeout(function () { if (!done) { done = true; res(false) } }, 3500)
    sync().then(function (ch) { if (!done) { done = true; clearTimeout(t); res(ch) } })
  })
  // A page keeps its data in memory, so new data from the cloud only shows after a reload; reloading also stops the
  // page from writing its older copy back. Pages that can reload their data themselves (ARCADE) set PDBMSyncNoBadge.
  function reloadOnce() {
    var last = +(sessionStorage.getItem('pdbm-sync-reloaded') || 0)
    if (Date.now() - last < 60000) return showToast('☁ 云端有新进度', '刷新', function () { location.reload() })
    try { sessionStorage.setItem('pdbm-sync-reloaded', String(Date.now())) } catch (e) { /* ignore */ }
    location.reload()
  }
  function onApplied() {
    if (window.PDBMSyncNoBadge) { window.dispatchEvent(new CustomEvent('pdbm-sync-remote')); return }
    var a = document.activeElement, typing = a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' || a.isContentEditable)
    if (typing) showToast('☁ 云端有新进度', '刷新', function () { location.reload() }); else reloadOnce()
  }
  ready.then(function (changed) { booted = true; if (changed && !window.PDBMSyncBeforeRender) onApplied() })
  appliedListeners.push(function () { if (booted) onApplied() })

  /* ---------- tiny badge for plain pages ---------- */
  var toastEl = null
  function showToast(text, action, fn) {
    if (window.PDBMSyncNoBadge || !document.body) return
    if (toastEl) toastEl.remove()
    toastEl = document.createElement('div')
    toastEl.setAttribute('role', 'status')
    toastEl.style.cssText = 'position:fixed;left:12px;bottom:52px;z-index:99999;background:#111827;color:#fff;font:13px/1.4 system-ui,sans-serif;padding:8px 10px;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.3);display:flex;gap:10px;align-items:center'
    toastEl.textContent = text
    if (action) { var b = document.createElement('button'); b.textContent = action; b.style.cssText = 'background:#38bdf8;color:#0b1220;border:0;border-radius:6px;padding:3px 8px;font:inherit;cursor:pointer'; b.onclick = fn; toastEl.appendChild(b) }
    document.body.appendChild(toastEl)
    setTimeout(function () { if (toastEl) toastEl.remove() }, 9000)
  }
  function badge() {
    if (window.PDBMSyncNoBadge || !document.body) return
    var a = document.createElement('button')
    a.type = 'button'
    a.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99998;background:rgba(17,24,39,.82);color:#fff;border:1px solid rgba(255,255,255,.15);border-radius:999px;font:12px/1 system-ui,sans-serif;padding:7px 10px;cursor:pointer;opacity:.85'
    var render = function (s) {
      var t = s.connected ? (s.phase === 'syncing' ? '☁ 同步中…' : s.phase === 'error' ? '☁ 同步出错' : s.phase === 'offline' ? '☁ 离线' : '☁ 已同步 ' + (s.lastSync ? new Date(s.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '')) : '☁ 开启云同步'
      a.textContent = t; a.title = s.error || (s.connected ? '点一下立即同步' : '在 ARCADE 存档页连接 GitHub，所有页面的进度都会同步')
    }
    a.onclick = function () { if (status().connected) sync(); else location.href = setupUrl }
    subs.push(render); render(status())
    document.body.appendChild(a)
  }
  var here = CUR && CUR.src
  var setupUrl = here ? new URL('arcade/#/save', here).href : 'arcade/#/save'
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', badge); else badge()

  window.PDBMSync = {
    ready: ready, status: status, connect: connect, disconnect: disconnect,
    sync: function () { return sync() }, pull: function () { return sync({ mode: 'pull' }) }, push: function () { return sync({ mode: 'push' }) },
    subscribe: function (f) { subs.push(f); return function () { subs = subs.filter(function (x) { return x !== f }) } },
    _merge3: merge3, _mergeArcade: mergeArcade,
  }
})()

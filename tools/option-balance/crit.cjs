// shared give-away test (same rule as tools/check-option-lengths.cjs)
const W = s => [...s].reduce((a, c) => a + (/[\u3000-\u9fff\uff00-\uffef]/.test(c) ? 2 : 1), 0)
function bad(o, a) {
  if (o.length < 3) return false
  const L = o.map(W), mx = Math.max(...L), mn = Math.min(...L), s = [...L].sort((x, y) => y - x), k = o.length
  if (mx <= 24) return (L[a] === mx && L[a] >= s[1] * 1.8) || (L[a] === mn && L[a] * 1.8 <= s[k - 2])
  const om = (L.reduce((x, y) => x + y, 0) - L[a]) / (k - 1)
  return mx / mn > 1.6 || (L[a] === mx && L[a] > s[1] * 1.15 && L[a] - s[1] >= 8) || (L[a] === mn && L[a] < s[k - 2] * 0.85 && s[k - 2] - L[a] >= 6) || L[a] > om * 1.35 || L[a] < om * 0.7
}
module.exports = { W, bad }

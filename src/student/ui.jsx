// 디자인의 인라인 style 문자열을 그대로 옮겨 쓰기 위한 도구와 공용 조각.
import { useEffect } from 'react'

const cache = new Map()

// 'height:38px;padding:0 12px' → { height: '38px', padding: '0 12px' }
export function css(str) {
  let o = cache.get(str)
  if (o) return o
  o = {}
  for (const part of str.split(';')) {
    const i = part.indexOf(':')
    if (i < 0) continue
    const k = part.slice(0, i).trim()
    const v = part.slice(i + 1).trim()
    if (!k) continue
    const key = k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
    o[key] = v
  }
  if (cache.size > 2000) cache.clear()
  cache.set(str, o)
  return o
}

// 디자인의 style-hover="background:var(--hover)" 대체
export const HOVER_CSS = `.bs-hov:hover{background:var(--hover)!important}`

export const S = {
  card: css('background:var(--panel);border:1px solid var(--card-bd);border-radius:var(--radius);box-shadow:var(--shadow)'),
  h1: css('margin:0;font-size:24px;font-weight:var(--h-fw)'),
  sub: css('margin:4px 0 0;color:var(--muted);text-wrap:pretty'),
  th: css('text-align:left;padding:10px 16px;font-size:var(--th-size);font-weight:var(--th-fw);color:var(--th-fg);border-bottom:1px solid var(--divider)'),
  td: css('padding:12px 16px;border-bottom:1px solid var(--divider);vertical-align:top'),
  btnPrimary: css('height:34px;padding:0 18px;border-radius:var(--btn-r);border:0;background:var(--accent);color:var(--on-accent);font-weight:var(--btn-fw);cursor:pointer'),
  btnNormal: css('height:34px;padding:0 16px;border-radius:var(--btn-r);border:var(--btn-bw) solid var(--btn-bd);background:transparent;color:var(--btn-fg);font-weight:var(--btn-fw);cursor:pointer'),
  close: css('width:32px;height:32px;border:0;border-radius:var(--ctl-r);background:transparent;cursor:pointer;font-size:18px;color:var(--muted)'),
  drawer: css('position:fixed;top:52px;right:0;bottom:0;width:min(480px,100%);background:var(--panel);border-left:1px solid var(--border);box-shadow:-8px 0 24px rgba(0,0,0,.12);z-index:25;overflow-y:auto;display:flex;flex-direction:column'),
}

export function Badge({ b, nowrap = true }) {
  if (!b) return null
  return (
    <span style={css(`display:inline-flex;align-items:center;gap:6px;padding:var(--bpad);border-radius:999px;font-size:13px;font-weight:600;${nowrap ? 'white-space:nowrap;' : ''}color:${b.c};background:color-mix(in srgb, ${b.c} var(--bmix), transparent)`)}>
      <span style={css(`width:8px;height:8px;border-radius:50%;background:${b.c}`)} />
      {b.label}
    </span>
  )
}

// 세그먼트 버튼 색 (디자인 on())
export const segOn = (a) => ({ bg: a ? 'var(--panel)' : 'transparent', fg: a ? 'var(--text)' : 'var(--muted)' })

// 칸 평균 배열 → SVG path (null 칸은 끊는다). 디자인 pathOf 그대로.
export function pathOf(vals, lo, hi) {
  const n = vals.length, r = hi - lo || 1
  let d = '', a = '', seg = []
  const flush = () => {
    if (seg.length) {
      d += seg.map((p, i) => (i ? 'L' : 'M') + p[0] + ',' + p[1]).join(' ') + ' '
      a += `M${seg[0][0]},32 ` + seg.map((p) => 'L' + p[0] + ',' + p[1]).join(' ') + ` L${seg[seg.length - 1][0]},32 Z `
    }
    seg = []
  }
  vals.forEach((v, i) => {
    if (v == null) { flush(); return }
    const x = ((i + 0.5) / n) * 100, y = 32 - ((Math.min(hi, Math.max(lo, v)) - lo) / r) * 30 - 1
    seg.push([x.toFixed(2), y.toFixed(2)])
  })
  flush()
  return { d, a }
}

// 가운데 확인창. Esc나 바깥을 누르면 닫는다(처리 중에는 닫지 않음).
export function Modal({ title, onClose, busy, children, actions }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose() }} style={css('position:fixed;inset:0;background:rgba(0,0,0,.4);display:grid;place-items:center;z-index:40;padding:24px')}>
      <div role="dialog" aria-modal="true" aria-label={title} style={css('width:100%;max-width:440px;background:var(--panel);border-radius:var(--radius);box-shadow:0 12px 40px rgba(0,0,0,.25);padding:24px;display:flex;flex-direction:column;gap:16px')}>
        <div style={css('font-size:18px;font-weight:var(--h-fw)')}>{title}</div>
        {children}
        <div style={css('display:flex;gap:8px;justify-content:flex-end')}>{actions}</div>
      </div>
    </div>
  )
}

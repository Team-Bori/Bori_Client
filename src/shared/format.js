// 서버 시각은 타임존 없는 한국 시간 LocalDateTime 문자열이다.
export const parseLdt = (s) => (s ? new Date(s) : null)
const z = (n) => String(n).padStart(2, '0')
export const fmtDateTime = (s) => {
  const d = parseLdt(s)
  return d ? `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}` : '-'
}
export const fmtShort = (s) => {
  const d = parseLdt(s)
  return d ? `${z(d.getMonth() + 1)}/${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}` : '-'
}
export const mmss = (t) => {
  t = Math.max(0, Math.floor(t))
  return `${z(Math.floor(t / 60))}:${z(t % 60)}`
}
export const hms = (t) => {
  t = Math.max(0, Math.floor(t))
  const h = Math.floor(t / 3600)
  return h ? `${h}:${z(Math.floor((t % 3600) / 60))}:${z(t % 60)}` : mmss(t)
}
export const dur = (t) => {
  if (t < 60) return '1분 미만'
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60)
  return h ? `${h}시간 ${z(m)}분` : `${m}분`
}
export const fpsL = (f) => (f == null ? '-' : `${f >= 100 ? Math.round(f) : Number(f).toFixed(1)} FPS`)

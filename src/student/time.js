import { useEffect, useState } from 'react'

// 서버와 같은 형식(타임존 없는 한국 시간 LocalDateTime)
const z = (n) => String(n).padStart(2, '0')
export function localIso(d) {
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`
}
// 1초마다 다시 그리기용
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

// 서버 LocalDateTime(소수 9자리까지)을 Date로. 소수는 3자리로 잘라 브라우저 차이를 없앤다.
export const ldt = (s) => (s ? new Date(String(s).replace(/(\.\d{3})\d+/, '$1')) : null)

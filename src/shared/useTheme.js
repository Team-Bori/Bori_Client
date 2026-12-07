import { useEffect, useState } from 'react'

// 디자인의 라이트/다크 토글. localStorage에 기억한다.
export function useTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem('bori-theme') || 'light')
  useEffect(() => { localStorage.setItem('bori-theme', theme) }, [theme])
  return [theme, () => setTheme((t) => (t === 'light' ? 'dark' : 'light'))]
}

import { useEffect, useRef } from 'react'

// 서버 → 브라우저 실시간 채널 /ws/client. 끊기면 1~30초 백오프로 다시 붙고 onReconnect를 부른다.
// onMessage({type, data})
export function useRealtime(enabled, onMessage, onReconnect) {
  const msgRef = useRef(onMessage)
  const recRef = useRef(onReconnect)
  msgRef.current = onMessage
  recRef.current = onReconnect

  useEffect(() => {
    if (!enabled) return
    let ws, timer, closed = false, delay = 1000, opened = false
    const connect = () => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws'
      ws = new WebSocket(`${proto}://${location.host}/ws/client`)
      ws.onopen = () => {
        delay = 1000
        if (opened) recRef.current?.()
        opened = true
      }
      ws.onmessage = (e) => {
        try { msgRef.current?.(JSON.parse(e.data)) } catch { /* 무시 */ }
      }
      ws.onclose = () => {
        if (closed) return
        timer = setTimeout(connect, delay)
        delay = Math.min(delay * 2, 30000)
      }
    }
    connect()
    return () => { closed = true; clearTimeout(timer); ws?.close() }
  }, [enabled])
}

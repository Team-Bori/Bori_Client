export const typeL = (t) => ({ JETSON: 'Jetson', SBC: 'SBC', MCU: 'MCU' })[t] || t

export const availBadge = (a) => ({
  OFFLINE: { label: '오프라인', c: 'var(--neutral)' },
  MAINTENANCE: { label: '점검중', c: 'var(--warn)' },
  BROKEN: { label: '고장', c: 'var(--err)' },
  NOT_EXECUTABLE: { label: '실행 불가', c: 'var(--neutral)' },
  MY_SESSION: { label: '내 세션', c: 'var(--ok)' },
  MY_TURN: { label: '내 차례', c: 'var(--accent)' },
  BUSY: { label: '사용중', c: 'var(--info)' },
  RESERVED: { label: '예약됨', c: 'var(--info)' },
  FREE: { label: '사용가능', c: 'var(--ok)' },
})[a] || { label: a, c: 'var(--neutral)' }

export const reasonL = (r) => ({
  NORMAL: ['정상 종료', 'var(--text)'],
  IDLE: ['유휴 자동 종료', 'var(--warn)'],
  FAILED: ['실행 실패', 'var(--err)'],
  FORCED: ['강제 종료', 'var(--neutral)'],
})[r] || ['진행 중', 'var(--ok)']

export const rbBadge = (st) => ({
  AVAILABLE: { label: '대여가능', c: 'var(--ok)' },
  RENTED: { label: '대여중', c: 'var(--info)' },
  RETURN_PENDING: { label: '반납대기', c: 'var(--warn)' },
  MAINTENANCE: { label: '점검중', c: 'var(--neutral)' },
  BROKEN: { label: '고장', c: 'var(--err)' },
})[st]

export const rentalBadge = (st) => ({
  RENTED: { label: '대여중', c: 'var(--info)' },
  RETURN_REQUESTED: { label: '반납 신청', c: 'var(--warn)' },
  RETURNED: { label: '반납 완료', c: 'var(--ok)' },
})[st]

export const measureL = (t) => (t === 'MCU' ? 'FPS · 메모리 · 정확도' : t === 'JETSON' ? 'FPS · 메모리 · 정확도 · CPU · 온도 · 전력' : 'FPS · 메모리 · 정확도 · CPU · 온도')

export const RANGES = [300, 900, 1800, 3600, 10800, 21600, 43200]
export const rangeL = (r) => ({ 300: '5분', 900: '15분', 1800: '30분', 3600: '1시간', 10800: '3시간', 21600: '6시간', 43200: '12시간' })[r]
export const rangeShort = (r) => ({ 300: '5m', 900: '15m', 1800: '30m', 3600: '1h', 10800: '3h', 21600: '6h', 43200: '12h' })[r]

// 지표 정의: [응답 키, 라벨, 단위, 색, 하한, 상한(null=자동)]
export const METRIC_DEFS = [
  ['fps', '추론 속도', 'FPS', 'var(--c1)', 0, null],
  ['memPct', '메모리 사용률', '%', 'var(--c4)', 0, 100],
  ['accuracyPct', '정확도', '%', 'var(--c3)', 0, 100],
  ['cpuPct', 'CPU 사용률', '%', 'var(--c3)', 0, 100],
  ['tempC', '온도', '°C', 'var(--c5)', 30, 90],
  ['powerW', '전력 소비', 'W', 'var(--c2)', 0, 15],
]
// 정확도는 L2가 계산하며 모든 보드에서 보낸다 (계산할 수 없는 모델이면 값이 없다).
export const hasMetric = (k, type) => k === 'fps' || k === 'memPct' || k === 'accuracyPct' || (k === 'powerW' ? type === 'JETSON' : type !== 'MCU')

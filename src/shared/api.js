// 백엔드 호출. 세션 쿠키 기반이라 같은 출처(/api, Vite 프록시)로만 부른다.
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || `요청 실패 (${status})`)
    this.status = status
    this.code = body?.code
    this.errors = body?.errors || []
  }
}

async function request(method, path, body) {
  const opt = { method, credentials: 'include', headers: {} }
  if (body instanceof FormData) opt.body = body
  else if (body !== undefined) {
    opt.headers['Content-Type'] = 'application/json'
    opt.body = JSON.stringify(body)
  }
  const res = await fetch(path, opt)
  const text = await res.text()
  const data = text ? safeJson(text) : null
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

function safeJson(t) {
  try { return JSON.parse(t) } catch { return null }
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b),
  put: (p, b) => request('PUT', p, b),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
}

// 필드 오류가 있으면 첫 번째 사유를, 없으면 message를 보여준다.
export function errMsg(e) {
  if (e instanceof ApiError) return e.errors[0]?.reason || e.message
  return '서버에 연결할 수 없습니다.'
}

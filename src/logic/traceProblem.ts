import {
  getTraceById,
  TRACE_BANK,
  type TraceEntry,
  type TracePoint,
  type TraceStroke,
} from '../data/traceBank'
import { shuffleList } from './hanziSelection'
import { ROUND_SIZE } from './playKind'

export type TraceQuestion = {
  traceId: string
}

export type TraceEvalReason = 'too_short' | 'off_start' | 'off_end' | 'off_path'

export type TraceEvalResult = {
  ok: boolean
  reason?: TraceEvalReason
}

const DOT_MAX_LENGTH = 16
const DOT_CENTER_RADIUS = 26
const START_END_RADIUS = 28
const PATH_TOLERANCE = 30
const MIN_LENGTH_RATIO = 0.45

function pointDistance(a: TracePoint, b: TracePoint): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function isFinitePoint(point: TracePoint): boolean {
  return Number.isFinite(point[0]) && Number.isFinite(point[1])
}

export function polylineLength(points: readonly TracePoint[]): number {
  let total = 0
  for (let i = 1; i < points.length; i += 1) {
    total += pointDistance(points[i - 1]!, points[i]!)
  }
  return total
}

function pointToSegmentDistance(p: TracePoint, a: TracePoint, b: TracePoint): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return pointDistance(p, a)
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

function pointToPolylineDistance(p: TracePoint, polyline: readonly TracePoint[]): number {
  if (polyline.length === 0) return Number.POSITIVE_INFINITY
  if (polyline.length === 1) return pointDistance(p, polyline[0]!)
  let best = Number.POSITIVE_INFINITY
  for (let i = 1; i < polyline.length; i += 1) {
    const dist = pointToSegmentDistance(p, polyline[i - 1]!, polyline[i]!)
    if (dist < best) best = dist
  }
  return best
}

function densifyPolyline(points: readonly TracePoint[], maxStep = 8): TracePoint[] {
  if (points.length <= 1) return points.slice()
  const out: TracePoint[] = [points[0]!]
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!
    const b = points[i]!
    const segLen = pointDistance(a, b)
    if (segLen > maxStep) {
      const steps = Math.ceil(segLen / maxStep)
      for (let s = 1; s < steps; s += 1) {
        const ratio = s / steps
        out.push([a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio])
      }
    }
    out.push(b)
  }
  return out
}

export function samplePolylinePoint(
  points: readonly TracePoint[],
  progress: number,
): { point: TracePoint; angleDeg: number } {
  if (points.length === 0) {
    return { point: [50, 50], angleDeg: 0 }
  }
  if (points.length === 1) {
    return { point: points[0]!, angleDeg: 0 }
  }

  const clamped = Math.max(0, Math.min(1, progress))
  const totalLen = polylineLength(points)
  if (totalLen <= 0) {
    return { point: points[0]!, angleDeg: 0 }
  }

  const targetDist = clamped * totalLen
  let walked = 0

  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!
    const b = points[i]!
    const segLen = pointDistance(a, b)
    if (walked + segLen >= targetDist || i === points.length - 1) {
      const localRatio = segLen > 0 ? Math.max(0, Math.min(1, (targetDist - walked) / segLen)) : 0
      const x = a[0] + (b[0] - a[0]) * localRatio
      const y = a[1] + (b[1] - a[1]) * localRatio
      const angleDeg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
      return { point: [x, y], angleDeg }
    }
    walked += segLen
  }

  const last = points[points.length - 1]!
  const prev = points[points.length - 2]!
  return {
    point: last,
    angleDeg: (Math.atan2(last[1] - prev[1], last[0] - prev[0]) * 180) / Math.PI,
  }
}

export function buildTraceRound(options?: {
  masteredIds?: readonly string[]
  focusIds?: readonly string[]
  /** 最近错字 + 遗忘曲线到期字（按优先级排序） */
  reviewIds?: readonly string[]
  /** 每局最多混入的复习字数，默认 2 */
  reviewCap?: number
  count?: number
  rng?: () => number
}): TraceQuestion[] {
  const rng = options?.rng ?? Math.random
  const masteredSet = new Set(options?.masteredIds ?? [])
  const focusSet = new Set(options?.focusIds ?? [])
  const available = TRACE_BANK.filter((entry) => !masteredSet.has(entry.id))
  const rawCount = options?.count ?? ROUND_SIZE
  const count = Math.max(0, Math.min(Math.floor(rawCount), available.length))
  if (count === 0) return []

  const focusPicked = shuffleList(
    available.filter((entry) => focusSet.has(entry.id)),
    rng,
  ).slice(0, count)
  const focusPickedIds = new Set(focusPicked.map((entry) => entry.id))
  // 温和混入遗忘曲线到期 / 最近答错的描红字
  const reviewCap = Math.max(0, Math.floor(options?.reviewCap ?? 2))
  const reviewPicked: TraceEntry[] = []
  for (const id of options?.reviewIds ?? []) {
    if (reviewPicked.length >= reviewCap || focusPicked.length + reviewPicked.length >= count) break
    if (focusPickedIds.has(id)) continue
    const entry = available.find((item) => item.id === id)
    if (entry) {
      reviewPicked.push(entry)
      focusPickedIds.add(entry.id)
    }
  }
  const restPicked = shuffleList(
    available.filter((entry) => !focusPickedIds.has(entry.id)),
    rng,
  ).slice(0, Math.max(0, count - focusPicked.length - reviewPicked.length))

  const picked = [...focusPicked, ...reviewPicked, ...restPicked]
  // 温和按笔画数从少到多递进，同笔画数内部保持随机顺序
  picked.sort((a, b) => a.strokes.length - b.strokes.length)

  return picked.map((entry) => ({ traceId: entry.id }))
}

export function isValidTraceQuestion(value: unknown): value is TraceQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  return typeof q.traceId === 'string' && getTraceById(q.traceId) !== undefined
}

export function evaluateStrokeTrace(
  stroke: TraceStroke,
  drawn: readonly TracePoint[],
): TraceEvalResult {
  if (stroke.points.length === 0 || drawn.length === 0) {
    return { ok: false, reason: 'too_short' }
  }
  if (!drawn.every(isFinitePoint) || !stroke.points.every(isFinitePoint)) {
    return { ok: false, reason: 'too_short' }
  }

  const expectedLen = polylineLength(stroke.points)
  const drawnStart = drawn[0]!
  const drawnEnd = drawn[drawn.length - 1]!

  // 短点画（总长 < 16）：允许 5 岁孩子在点中心 26 半径内轻点或短划
  if (expectedLen < DOT_MAX_LENGTH) {
    const { point: center } = samplePolylinePoint(stroke.points, 0.5)
    if (pointDistance(drawnStart, center) > DOT_CENTER_RADIUS) {
      return { ok: false, reason: 'off_start' }
    }
    if (pointDistance(drawnEnd, center) > DOT_CENTER_RADIUS) {
      return { ok: false, reason: 'off_end' }
    }
    const samples = densifyPolyline(drawn, 8)
    let sumDist = 0
    let maxDist = 0
    for (const pt of samples) {
      const dist = pointToPolylineDistance(pt, stroke.points)
      sumDist += dist
      if (dist > maxDist) maxDist = dist
    }
    const avgDist = sumDist / samples.length
    if (avgDist > PATH_TOLERANCE || maxDist > PATH_TOLERANCE) {
      return { ok: false, reason: 'off_path' }
    }
    return { ok: true }
  }

  const drawnLen = polylineLength(drawn)
  if (drawn.length < 2 || drawnLen < expectedLen * MIN_LENGTH_RATIO) {
    return { ok: false, reason: 'too_short' }
  }

  const strokeStart = stroke.points[0]!
  const strokeEnd = stroke.points[stroke.points.length - 1]!

  if (pointDistance(drawnStart, strokeStart) > START_END_RADIUS) {
    return { ok: false, reason: 'off_start' }
  }

  if (pointDistance(drawnEnd, strokeEnd) > START_END_RADIUS) {
    return { ok: false, reason: 'off_end' }
  }

  const samples = densifyPolyline(drawn, 8)
  let sumDist = 0
  let maxDist = 0
  for (const pt of samples) {
    const dist = pointToPolylineDistance(pt, stroke.points)
    sumDist += dist
    if (dist > maxDist) maxDist = dist
  }
  const avgDist = sumDist / samples.length

  if (avgDist > PATH_TOLERANCE || maxDist > PATH_TOLERANCE) {
    return { ok: false, reason: 'off_path' }
  }

  return { ok: true }
}

function formatCoord(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Object.is(rounded, -0) ? '0' : String(rounded)
}

export function strokeToSvgPath(points: readonly TracePoint[]): string {
  if (points.length === 0) return ''
  const [first, ...rest] = points
  const head = `M ${formatCoord(first![0])} ${formatCoord(first![1])}`
  if (rest.length === 0) return head
  return `${head} ${rest.map((p) => `L ${formatCoord(p[0])} ${formatCoord(p[1])}`).join(' ')}`
}

import { localDay, type UsageKind } from './logic'

export function plainText(value: string, max = 500) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/<[^>]*>/g, '').trim().slice(0, max)
}

export interface SeatRecord {
  code: string
  label: string
  status: 'enabled' | 'paused'
  expiresOn: string
  deviceLimit: number
  devices: Record<string, string>
  lastUsedAt: string
  today: string
  todayCount: number
}

export type SeatDecision = 'ok' | 'missing' | 'paused' | 'expired' | 'full'

const USAGE_KEYS = ['at', 'day', 'month', 'kind', 'seatId', 'label'] as const
const CONSENT_KEYS = ['seatId', 'label', 'agreed', 'version', 'acceptedAt'] as const

export function judgeSeat(seat: SeatRecord | null, deviceId: string, now = new Date()): SeatDecision {
  if (!seat) return 'missing'
  if (seat.status !== 'enabled') return 'paused'
  if (seat.expiresOn && seat.expiresOn < localDay(now)) return 'expired'
  const known = Object.prototype.hasOwnProperty.call(seat.devices, deviceId)
  if (!known && Object.keys(seat.devices).length >= seat.deviceLimit) return 'full'
  return 'ok'
}

export function markDevice(seat: SeatRecord, deviceId: string, now = new Date()): SeatRecord {
  return {
    ...seat,
    devices: { ...seat.devices, [deviceId]: now.toISOString() },
    lastUsedAt: now.toISOString(),
  }
}

export function countCall(seat: SeatRecord, now = new Date()): SeatRecord {
  const day = localDay(now)
  const todayCount = seat.today === day ? seat.todayCount + 1 : 1
  return { ...seat, today: day, todayCount, lastUsedAt: now.toISOString() }
}

export function overCap(seat: SeatRecord, cap: number, now = new Date()) {
  if (!cap || cap < 1) return false
  return seat.today === localDay(now) && seat.todayCount >= cap
}

export function usageBody(seatId: string, label: string, kind: UsageKind, now = new Date()) {
  const day = localDay(now)
  return {
    at: now.toISOString(),
    day,
    month: day.slice(0, 7),
    kind,
    seatId,
    label: label.slice(0, 40),
  }
}

export function usageBodyKeys() {
  return [...USAGE_KEYS]
}

export function consentBody(seatId: string, label: string, version: string, acceptedAt: string) {
  return {
    seatId,
    label: plainText(label, 40),
    agreed: true as const,
    version: plainText(version, 40),
    acceptedAt,
  }
}

export function consentBodyKeys() {
  return [...CONSENT_KEYS]
}

export function feedbackBody(seatId: string, label: string, text: string, now = new Date()) {
  return {
    at: now.toISOString(),
    text: plainText(text, 999),
    status: 'open' as const,
    note: '',
    seatId,
    label: plainText(label, 40),
  }
}

export function distinctSeatIds(events: { at: string; seatId?: string }[], now = new Date()) {
  const day = localDay(now)
  return new Set(events.filter((event) => localDay(new Date(event.at)) === day && event.seatId).map((event) => event.seatId as string))
}

import { describe, expect, it } from 'vitest'
import { consentBody, consentBodyKeys, judgeSeat, markDevice, overCap, usageBody, usageBodyKeys, feedbackBody, distinctSeatIds, plainText, type SeatRecord } from './trial'

const now = new Date(2026, 11, 16, 10, 0, 0)

function seat(patch: Partial<SeatRecord> = {}): SeatRecord {
  return {
    code: 'PL-ABC123',
    label: '同事 A',
    status: 'enabled',
    expiresOn: '2026-12-31',
    deviceLimit: 2,
    devices: {},
    lastUsedAt: '',
    today: '',
    todayCount: 0,
    ...patch,
  }
}

describe('trial seats', () => {
  it('accepts a new device, then refuses a third', () => {
    expect(judgeSeat(seat(), 'phone-1', now)).toBe('ok')
    const used = markDevice(seat({ devices: { 'phone-1': now.toISOString(), 'phone-2': now.toISOString() } }), 'phone-1', now)
    expect(judgeSeat(used, 'phone-1', now)).toBe('ok')
    expect(judgeSeat(used, 'phone-3', now)).toBe('full')
  })

  it('blocks a paused or expired code without looking at pet data', () => {
    expect(judgeSeat(seat({ status: 'paused' }), 'phone-1', now)).toBe('paused')
    expect(judgeSeat(seat({ expiresOn: '2026-12-01' }), 'phone-1', now)).toBe('expired')
    expect(judgeSeat(null, 'phone-1', now)).toBe('missing')
  })

  it('counts people and calls without storing a question', () => {
    const body = usageBody('PL-ABC123', '同事 A', 'failed', now)
    expect(Object.keys(body).sort()).toEqual([...usageBodyKeys()].sort())
    expect(JSON.stringify(body)).not.toMatch(/便便|病歷|photo|question/)
    expect(feedbackBody('PL-ABC123', '同事 A', '按鈕太細', now).note).toBe('')
    expect(plainText('<script>alert(1)</script>按鈕太細')).toBe('alert(1)按鈕太細')
    expect(feedbackBody('PL-ABC123', '同事 A', '<img src=x onerror=alert(1)>', now).text).not.toContain('<')
    expect(distinctSeatIds([
      { at: now.toISOString(), seatId: 'PL-ABC123' },
      { at: now.toISOString(), seatId: 'PL-ABC123' },
      { at: now.toISOString(), seatId: 'PL-ZZZ' },
    ], now).size).toBe(2)
    expect(overCap(seat({ today: '2026-12-16', todayCount: 3 }), 3, now)).toBe(true)
  })

  it('records only consent flag, version, and time for admin', () => {
    const body = consentBody('deviceABC123', '裝置 ABC1', '2026-12-31', '2026-12-31T02:00:00.000Z')
    expect(Object.keys(body).sort()).toEqual([...consentBodyKeys()].sort())
    expect(body.agreed).toBe(true)
    expect(JSON.stringify(body)).not.toMatch(/photo|便便|病歷|question|chat/)
  })
})

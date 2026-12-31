import { describe, expect, it } from 'vitest'
import { can, capReached, demoOverview, hashPassphrase, idleExpired, summarizeUsage, activeAnnouncements, feedbackRows, openFeedbackCount, usageByPerson, mergeTrialRoster, personExperience, userConsentRows, verifyPassphrase } from './logic'
import type { Kv } from '../lib/storage'
import { emptyAdmin, loadAdmin, loadPublic, projectPublic, saveAdmin } from './store'

function memoryKv(): Kv {
  const dump = new Map<string, string>()
  return {
    getItem: (key) => (dump.has(key) ? dump.get(key)! : null),
    setItem: (key, value) => { dump.set(key, value) },
    removeItem: (key) => { dump.delete(key) },
  }
}

const now = new Date(2026, 11, 16, 10, 0, 0)

describe('admin overview', () => {
  it('stays empty and does not invent cost when nobody has called the assistant', () => {
    const summary = summarizeUsage([], now)
    expect(summary.todayCalls).toBe(0)
    expect(summary.thisBrowserUsed).toBe(false)
    expect(summary.cost).toBeNull()
    expect(summary.alert).toBeNull()
    expect(summary.shared).toBe(false)
  })

  it('flags a jump in failures without turning demo numbers into real usage', () => {
    const summary = summarizeUsage([
      { id: 'a', at: new Date(2026, 11, 15, 9).toISOString(), kind: 'failed' },
      { id: 'b', at: new Date(2026, 11, 16, 9).toISOString(), kind: 'failed' },
      { id: 'c', at: new Date(2026, 11, 16, 9, 5).toISOString(), kind: 'failed' },
      { id: 'd', at: new Date(2026, 11, 16, 9, 6).toISOString(), kind: 'blocked' },
    ], now)
    expect(summary.todayFailures).toBe(2)
    expect(mergeTrialRoster(
      [{ code: 'PL-LOCAL', label: '未上傳' }, { code: 'PL-A', label: '舊' }],
      [{ code: 'PL-A', label: '同事 A', lastUsedAt: '2026-12-16T01:00:00.000Z' }],
    )).toEqual([
      { code: 'PL-A', label: '同事 A', lastUsedAt: '2026-12-16T01:00:00.000Z' },
      { code: 'PL-LOCAL', label: '未上傳' },
    ])
    const experience = personExperience('PL-A', [
      { id: 'b', at: new Date(2026, 11, 16, 9).toISOString(), kind: 'failed', seatId: 'PL-A', label: '同事 A' },
    ], [{ seatId: 'PL-A', text: '某個掣難撳' }], now)
    expect(experience.today).toBe(1)
    expect(experience.failed).toBe(1)
    expect(experience.feedback).toEqual(['某個掣難撳'])
    expect(usageByPerson([
      { id: 'b', at: new Date(2026, 11, 16, 9).toISOString(), kind: 'failed', seatId: 'PL-A', label: '同事 A' },
      { id: 'c', at: new Date(2026, 11, 16, 9, 5).toISOString(), kind: 'answered', seatId: 'PL-B', label: '同事 B' },
    ], now).map((row) => row.label)).toEqual(['同事 A', '同事 B'])
    expect(summary.todayBlocked).toBe(1)
    expect(summary.alert).toContain('失敗')
    expect(JSON.stringify(summary)).not.toContain('6.5')
    expect(demoOverview().demo).toBe(true)
  })

  it('counts only answers inside the daily cap', () => {
    const events = [
      { id: 'a', at: now.toISOString(), kind: 'answered' as const },
      { id: 'b', at: now.toISOString(), kind: 'answered' as const },
    ]
    expect(capReached(events, 2, now)).toBe(true)
    expect(capReached(events, 0, now)).toBe(false)
  })
})

describe('admin access and notices', () => {
  it('lets operations change the roster but not accounts, and support change nothing', () => {
    expect(can('owner', 'accounts')).toBe(true)
    expect(can('operations', 'seats')).toBe(true)
    expect(can('operations', 'accounts')).toBe(false)
    expect(can('support', 'feedback')).toBe(false)
  })

  it('expires an idle session', () => {
    expect(idleExpired(now.getTime() - 16 * 60 * 1000, 15, now.getTime())).toBe(true)
    expect(idleExpired(now.getTime() - 5 * 60 * 1000, 15, now.getTime())).toBe(false)
  })

  it('shows an announcement only inside its window', () => {
    const item = { id: 'n', title: '試點', body: '今晚維護', startsAt: '2026-12-16T01:00:00', endsAt: '2026-12-16T12:00:00' }
    expect(activeAnnouncements([item], now)).toHaveLength(1)
    expect(activeAnnouncements([item], new Date(2026, 11, 17))).toHaveLength(0)
  })

  it('keeps feedback status without storing a chat, and the public notice has no secrets', async () => {
    const rows = feedbackRows(
      [{ id: 'in-1', at: now.toISOString(), text: '按鈕太細' }],
      { 'in-1': { status: 'doing', note: '下個版本' } },
    )
    expect(rows[0].status).toBe('doing')
    expect(openFeedbackCount(rows)).toBe(1)
    const db = emptyAdmin()
    db.accounts.push({ id: 'a', name: '輝', role: 'owner', salt: 's', passHash: await hashPassphrase('secret-pass', 's') })
    db.assistantPaused = true
    db.announcements.push({ id: 'n', title: '通知', body: '短暫停', startsAt: '2026-12-01T00:00:00', endsAt: '2026-12-31T00:00:00' })
    const kv = memoryKv()
    saveAdmin(kv, db)
    const pub = loadPublic(kv)
    expect(pub.assistantPaused).toBe(true)
    expect(JSON.stringify(pub)).not.toContain('secret-pass')
    expect(JSON.stringify(pub)).not.toContain('passHash')
    expect(JSON.stringify(projectPublic(db))).not.toContain('pawlog-db')
    const loaded = loadAdmin(kv)
    expect(loaded.accounts[0].role).toBe('owner')
    expect(loaded.accounts[0].passHash).not.toBe('secret-pass')
    const checked = await verifyPassphrase('secret-pass', 's', loaded.accounts[0].passHash)
    expect(checked.ok).toBe(true)
    expect(userConsentRows(
      [{ seatId: 'device-1', label: '裝置 1', agreed: true, version: '2026-12-31', acceptedAt: '2026-12-31T02:00:00.000Z' }],
      [{ id: 'u1', at: now.toISOString(), kind: 'answered', seatId: 'device-2', label: '裝置 2' }],
    )).toEqual([
      { seatId: 'device-1', label: '裝置 1', agreed: true, version: '2026-12-31', acceptedAt: '2026-12-31T02:00:00.000Z' },
      { seatId: 'device-2', label: '裝置 2', agreed: false, version: '', acceptedAt: '' },
    ])
    expect(checked.upgraded?.startsWith('pbkdf2$')).toBe(true)
    expect((await verifyPassphrase('secret-pass', 's', checked.upgraded ?? '')).ok).toBe(true)
    expect((await verifyPassphrase('wrong-pass', 's', loaded.accounts[0].passHash)).ok).toBe(false)
  })
})

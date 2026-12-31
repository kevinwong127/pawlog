import { afterEach, describe, expect, it, vi } from 'vitest'
import { connectOwner, loadOwnerSnapshot, submitFeedback, submitPrivacy, submitSharedConsent } from './cloud'

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function installStorage() {
  const dump = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => dump.get(key) ?? null,
    setItem: (key: string, value: string) => { dump.set(key, value) },
    removeItem: (key: string) => { dump.delete(key) },
  })
  return dump
}

describe('connectOwner', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('does not report success when the owner record cannot be created', async () => {
    const dump = installStorage()
    const fetcher = vi.fn(async (url: string) => {
      if (String(url).includes('signInWithPassword')) return json(400, { error: { message: 'EMAIL_NOT_FOUND' } })
      if (String(url).includes('accounts:signUp')) return json(200, { idToken: 'tok', refreshToken: 'ref', localId: 'user-1', expiresIn: '3600' })
      if (String(url).includes('/owners/user-1')) return json(404, {})
      if (String(url).includes('/meta/ownerBoot')) return json(404, {})
      if (String(url).includes('documentId=ownerBoot')) return json(200, { name: 'meta/ownerBoot', fields: { uid: { stringValue: 'user-1' } } })
      if (String(url).includes('documentId=user-1')) return json(403, { error: { status: 'PERMISSION_DENIED' } })
      return json(500, {})
    })
    const result = await connectOwner('owner@example.com', 'secret-pass', '輝', fetcher as unknown as typeof fetch)
    expect(result).toBe('failed')
    expect(dump.get('pawlog-cloud-owner')).toBeUndefined()
  })

  it('rejects a later password account when someone else already owns the trial', async () => {
    installStorage()
    const fetcher = vi.fn(async (url: string) => {
      if (String(url).includes('signInWithPassword')) return json(200, { idToken: 'tok', refreshToken: 'ref', localId: 'user-2', expiresIn: '3600' })
      if (String(url).includes('/owners/user-2')) return json(404, {})
      if (String(url).includes('/meta/ownerBoot')) return json(200, { name: 'meta/ownerBoot', fields: { uid: { stringValue: 'user-1' } } })
      return json(500, {})
    })
    const result = await connectOwner('other@example.com', 'secret-pass', '其他人', fetcher as unknown as typeof fetch)
    expect(result).toBe('failed')
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('documentId=user-2'))).toBe(false)
  })

  it('creates the first owner when sign-in says the credentials are invalid because the account does not exist', async () => {
    installStorage()
    const fetcher = vi.fn(async (url: string) => {
      if (String(url).includes('signInWithPassword')) return json(400, { error: { message: 'INVALID_LOGIN_CREDENTIALS' } })
      if (String(url).includes('accounts:signUp')) return json(200, { idToken: 'tok', refreshToken: 'ref', localId: 'user-1', expiresIn: '3600' })
      if (String(url).includes('/owners/user-1')) return json(404, {})
      if (String(url).includes('/meta/ownerBoot') && !String(url).includes('documentId')) return json(404, {})
      if (String(url).includes('documentId=ownerBoot')) return json(200, {})
      if (String(url).includes('documentId=user-1')) return json(200, {})
      return json(500, {})
    })
    const result = await connectOwner('owner@example.com', 'secret-pass', '輝', fetcher as unknown as typeof fetch)
    expect(result).toBe('created')
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('accounts:signUp'))).toBe(true)
  })

  it('does not create a second account when the email already exists and the password is wrong', async () => {
    installStorage()
    const fetcher = vi.fn(async (url: string) => {
      if (String(url).includes('signInWithPassword')) return json(400, { error: { message: 'INVALID_LOGIN_CREDENTIALS' } })
      if (String(url).includes('accounts:signUp')) return json(400, { error: { message: 'EMAIL_EXISTS' } })
      return json(500, {})
    })
    const result = await connectOwner('owner@example.com', 'wrong-pass', '輝', fetcher as unknown as typeof fetch)
    expect(result).toBe('failed')
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('documentId=ownerBoot'))).toBe(false)
  })

  it('loads the trial list, usage, and feedback as soon as the owner token exists', async () => {
    const dump = installStorage()
    dump.set('pawlog-cloud-owner', JSON.stringify({ idToken: 'tok', refreshToken: 'ref', localId: 'user-1', expiresAt: Date.now() + 3_600_000 }))
    const doc = (name: string, fields: Record<string, { stringValue: string }>) => ({ name, fields })
    const fetcher = vi.fn(async (url: string) => {
      const path = String(url)
      if (path.includes(':runQuery')) {
        return json(200, [{ document: doc('projects/p/databases/(default)/documents/usage/u1', { at: { stringValue: '2026-12-16T01:00:00.000Z' }, kind: { stringValue: 'answered' }, seatId: { stringValue: 'PL-A' }, label: { stringValue: '同事 A' } }) }])
      }
      if (path.includes('/feedback')) {
        return json(200, { documents: [doc('projects/p/databases/(default)/documents/feedback/f1', { at: { stringValue: '2026-12-16T02:00:00.000Z' }, text: { stringValue: '某個掣難撳' }, status: { stringValue: 'open' }, note: { stringValue: '' }, seatId: { stringValue: 'PL-A' }, label: { stringValue: '同事 A' } })] })
      }
      if (path.includes('/privacyRequests')) return json(200, { documents: [] })
      if (path.includes('/consents')) {
        return json(200, { documents: [{ name: 'projects/p/databases/(default)/documents/consents/deviceABC123', fields: { seatId: { stringValue: 'deviceABC123' }, label: { stringValue: '裝置 ABC1' }, agreed: { booleanValue: true }, version: { stringValue: '2026-12-31' }, acceptedAt: { stringValue: '2026-12-31T02:00:00.000Z' } } }] })
      }
      if (path.includes('/trialCodes')) {
        return json(200, { documents: [doc('projects/p/databases/(default)/documents/trialCodes/PL-A', { label: { stringValue: '同事 A' }, status: { stringValue: 'enabled' }, expiresOn: { stringValue: '2026-12-31' }, lastUsedAt: { stringValue: '2026-12-16T01:00:00.000Z' } })] })
      }
      return json(404, {})
    })
    const snapshot = await loadOwnerSnapshot(fetcher as unknown as typeof fetch)
    expect(snapshot?.events[0].seatId).toBe('PL-A')
    expect(snapshot?.notes[0].text).toBe('某個掣難撳')
    expect(snapshot?.seats?.[0].lastUsedAt).toBe('2026-12-16T01:00:00.000Z')
    expect(snapshot?.consents[0]).toEqual({
      seatId: 'deviceABC123',
      label: '裝置 ABC1',
      agreed: true,
      version: '2026-12-31',
      acceptedAt: '2026-12-31T02:00:00.000Z',
    })
  })

  it('accepts the first account only after both records are written', async () => {
    installStorage()
    const fetcher = vi.fn(async (url: string) => {
      if (String(url).includes('signInWithPassword')) return json(400, { error: { message: 'EMAIL_NOT_FOUND' } })
      if (String(url).includes('accounts:signUp')) return json(200, { idToken: 'tok', refreshToken: 'ref', localId: 'user-1', expiresIn: '3600' })
      if (String(url).includes('/owners/user-1')) return json(404, {})
      if (String(url).includes('/meta/ownerBoot') && !String(url).includes('documentId')) return json(404, {})
      if (String(url).includes('documentId=ownerBoot')) return json(200, {})
      if (String(url).includes('documentId=user-1')) return json(200, {})
      return json(500, {})
    })
    const result = await connectOwner('owner@example.com', 'secret-pass', '輝', fetcher as unknown as typeof fetch)
    expect(result).toBe('created')
  })
})

describe('visitors without a trial code', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('sends feedback for a new device without a trial code or pet records', async () => {
    installStorage()
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes('accounts:signUp')) return json(200, { idToken: 'tok', refreshToken: 'ref', localId: 'deviceABC123', expiresIn: '3600' })
      if (String(url).includes('/feedback')) return json(200, { init })
      return json(500, {})
    })
    await expect(submitFeedback('某個掣難撳', fetcher as unknown as typeof fetch)).resolves.toBe(true)
    const feedback = fetcher.mock.calls.find(([url]) => String(url).includes('/feedback'))
    const body = JSON.parse(String((feedback?.[1] as RequestInit).body)) as { fields: Record<string, { stringValue?: string }> }
    expect(body.fields.seatId.stringValue).toBe('deviceABC123')
    expect(body.fields.label.stringValue).toContain('裝置')
    expect(JSON.stringify(body)).not.toMatch(/photo|便便|病歷|question/)
  })

  it('still queues a privacy request without attaching it to a trial code', async () => {
    installStorage()
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes('accounts:signUp')) return json(200, { idToken: 'tok', refreshToken: 'ref', localId: 'device-1', expiresIn: '3600' })
      if (String(url).includes('/privacyRequests')) return json(200, {})
      return json(500, { url, init })
    })
    await expect(submitPrivacy('export', fetcher as unknown as typeof fetch)).resolves.toBe(true)
    const privacy = fetcher.mock.calls.find(([url]) => String(url).includes('/privacyRequests'))
    const body = JSON.parse(String((privacy?.[1] as RequestInit).body)) as { fields: { seatId: { stringValue: string } } }
    expect(body.fields.seatId.stringValue).toBe('')
  })

  it('uploads only consent flag, version, and time', async () => {
    installStorage()
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes('accounts:signUp')) return json(200, { idToken: 'tok', refreshToken: 'ref', localId: 'deviceABC123', expiresIn: '3600' })
      if (String(url).includes('/consents')) return json(200, { init })
      return json(500, {})
    })
    await expect(submitSharedConsent({ version: '2026-12-31', acceptedAt: '2026-12-31T02:00:00.000Z' }, fetcher as unknown as typeof fetch)).resolves.toBe(true)
    const consent = fetcher.mock.calls.find(([url]) => String(url).includes('/consents'))
    const body = JSON.parse(String((consent?.[1] as RequestInit).body)) as { fields: Record<string, { stringValue?: string; booleanValue?: boolean }> }
    expect(body.fields.seatId.stringValue).toBe('deviceABC123')
    expect(body.fields.agreed.booleanValue).toBe(true)
    expect(body.fields.version.stringValue).toBe('2026-12-31')
    expect(body.fields.acceptedAt.stringValue).toBe('2026-12-31T02:00:00.000Z')
    expect(JSON.stringify(body)).not.toMatch(/photo|便便|病歷|question|chat/)
  })
})

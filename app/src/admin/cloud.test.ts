import { afterEach, describe, expect, it, vi } from 'vitest'
import { connectOwner } from './cloud'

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

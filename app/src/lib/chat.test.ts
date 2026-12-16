import { describe, expect, it } from 'vitest'
import { mergeBackup } from './backup'
import { chatThread, withChatThread, withoutChatThread } from './chat'
import { createMimmyDemo } from './demo'
import { emptyDb, loadDb, saveDb, withoutDemo, type Kv } from './storage'
import { DB_KEY, type ChatTurn } from './types'

function memoryKv(): Kv & { dump: Record<string, string> } {
  const dump: Record<string, string> = {}
  return {
    dump,
    getItem: (key) => (key in dump ? dump[key] : null),
    setItem: (key, value) => {
      dump[key] = value
    },
    removeItem: (key) => {
      delete dump[key]
    },
  }
}

function turn(id: string, petId: string, role: ChatTurn['role'], text: string): ChatTurn {
  return { id, petId, role, text }
}

describe('assistant memory', () => {
  it('keeps one pet thread in pawlog-db and leaves the other pet alone', () => {
    const db = emptyDb()
    db.pets.push(
      { id: 'pet-a', name: '豆豆', species: 'dog', conditions: [], meds: [] },
      { id: 'pet-b', name: 'Mimmy', species: 'cat', conditions: [], meds: [] },
    )
    db.records.push({ id: 'r1', petId: 'pet-a', date: '2026-12-01', type: 'poo', value: 1 })
    const saved = withChatThread(db, 'pet-a', [
      turn('c1', 'pet-a', 'user', '我想帶豆豆出街，可以當一次短途出門'),
      turn('c2', 'pet-a', 'assistant', '要帶水。'),
    ])
    const kv = memoryKv()
    saveDb(kv, saved)
    const loaded = loadDb(kv)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(kv.dump[DB_KEY]).toContain('短途')
    expect(chatThread(loaded.db, 'pet-a').map((row) => row.text)).toEqual([
      '我想帶豆豆出街，可以當一次短途出門',
      '要帶水。',
    ])
    expect(chatThread(loaded.db, 'pet-b')).toEqual([])
    expect(loaded.db.records).toHaveLength(1)
  })

  it('clears only that pet’s chat and keeps records and the aid archive', () => {
    const db = createMimmyDemo(new Date(2026, 11, 4, 15, 0, 0))
    db.aidQA.push({ id: 'qa-1', petId: db.pets[0].id, date: '2026-12-04', question: '出街', answer: '帶水' })
    const withChat = withChatThread(db, db.pets[0].id, [turn('c1', db.pets[0].id, 'user', '出街')])
    const cleared = withoutChatThread(withChat, db.pets[0].id)
    expect(chatThread(cleared, db.pets[0].id)).toEqual([])
    expect(cleared.records.length).toBe(withChat.records.length)
    expect(cleared.aidQA).toHaveLength(1)
    expect(cleared.pets[0].meds.length).toBeGreaterThan(0)
  })

  it('drops a demo pet’s chat when the demo is removed, and remaps chats on merge', () => {
    const demo = createMimmyDemo(new Date(2026, 11, 4, 15, 0, 0))
    const threaded = withChatThread(demo, demo.pets[0].id, [turn('c1', demo.pets[0].id, 'user', '示範對話')])
    const kept = withoutDemo(threaded)
    expect(kept.chats ?? []).toEqual([])

    const current = emptyDb()
    current.pets.push({ id: 'pet-a', name: '旺財', species: 'dog', conditions: [], meds: [] })
    const incoming = emptyDb()
    incoming.pets.push({ id: 'pet-a', name: '芝麻', species: 'dog', conditions: [], meds: [] })
    incoming.chats = [turn('c9', 'pet-a', 'user', '芝麻嘅對話')]
    const merged = mergeBackup(current, incoming)
    const sesame = merged.pets.find((pet) => pet.name === '芝麻')
    expect(sesame?.id).not.toBe('pet-a')
    expect(chatThread(merged, sesame?.id ?? '').map((row) => row.text)).toEqual(['芝麻嘅對話'])
    expect(chatThread(merged, 'pet-a')).toEqual([])
  })
})

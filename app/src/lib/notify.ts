import { NOTIFY_LOG_KEY } from './types'

export type NotifyPermission = NotificationPermission | 'unsupported'

export function notifyPermission(): NotifyPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

export async function askNotifyPermission(): Promise<NotifyPermission> {
  if (notifyPermission() === 'unsupported') return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return notifyPermission()
  }
}

export async function registerWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  } catch {
    return null
  }
}

export function readNotifyLog(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(NOTIFY_LOG_KEY) ?? '[]') as unknown
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function writeNotifyLog(ids: string[]) {
  localStorage.setItem(NOTIFY_LOG_KEY, JSON.stringify(ids.slice(-200)))
}

export async function showMedNotification(title: string, body: string, tag: string) {
  if (notifyPermission() !== 'granted') return false
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (registration) {
      await registration.showNotification(title, {
        body,
        tag,
        icon: `${import.meta.env.BASE_URL}icon-192.png`,
        data: { url: './' },
      })
      return true
    }
    const notification = new Notification(title, { body, tag })
    notification.onclick = () => window.focus()
    return true
  } catch {
    return false
  }
}

export async function scheduleUpcoming(title: string, body: string, tag: string, when: number) {
  if (notifyPermission() !== 'granted') return false
  if (typeof window === 'undefined' || !('TimestampTrigger' in window)) return false
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    registration?.active?.postMessage({ type: 'schedule', title, body, tag, when })
    return true
  } catch {
    return false
  }
}

export async function setDueBadge(count: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
  try {
    if (count > 0 && nav.setAppBadge) await nav.setAppBadge(count)
    else if (nav.clearAppBadge) await nav.clearAppBadge()
  } catch {
    /* badges are optional */
  }
}

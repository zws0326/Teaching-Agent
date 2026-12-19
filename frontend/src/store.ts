import { useSyncExternalStore } from 'react'

export class Store<T extends object> {
  private subscribers = new Set<() => void>()
  constructor(public current: T) {}
  update(patch: Partial<T>) {
    if (Object.entries(patch).every(([key, value]) => this.current[key as keyof T] === value)) return
    this.current = { ...this.current, ...patch }
    this.subscribers.forEach(fn => fn())
  }
  subscribe = (fn: () => void) => {
    this.subscribers.add(fn)
    return () => { this.subscribers.delete(fn) }
  }
}
export function useStore<T extends object>(store: Store<T>) {
  return useSyncExternalStore(store.subscribe, () => store.current)
}
export function useField<T extends object,K extends keyof T>(store: Store<T>, key: K) {
  return useSyncExternalStore(store.subscribe, () => store.current[key])
}

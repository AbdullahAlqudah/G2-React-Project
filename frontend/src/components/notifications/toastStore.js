export function createToastStore() {
  let items = []
  let nextId = 0
  const listeners = new Set()
  function update(value) {
    items = value
    listeners.forEach(listener => listener())
  }
  return {
    getSnapshot: () => items,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    publish(kind, key) {
      // Compound forms can dispatch several writes. Avoid duplicate visible alerts.
      if (items.some(item => item.kind === kind && item.key === key)) return
      update([...items, { id: ++nextId, kind, key }].slice(-4))
    },
    dismiss(id) {
      if (items.some(item => item.id === id)) update(items.filter(item => item.id !== id))
    },
    clear() {
      if (items.length) update([])
    },
  }
}
export const toastStore = createToastStore()

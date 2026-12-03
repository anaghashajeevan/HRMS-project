import { useRegisterSW } from 'virtual:pwa-register/react'

export default function PWAUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <div className="fixed bottom-4 right-4 z-50 rounded-lg border bg-white p-4 shadow-lg">
      <p className="mb-2 text-sm">A new version is available.</p>
      <div className="flex gap-2">
        <button
          className="rounded bg-blue-700 px-3 py-1 text-sm text-white"
          onClick={() => updateServiceWorker(true)}
        >
          Update
        </button>
        <button
          className="rounded border px-3 py-1 text-sm"
          onClick={() => setNeedRefresh(false)}
        >
          Later
        </button>
      </div>
    </div>
  )
}
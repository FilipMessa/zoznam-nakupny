import { createToaster } from '@chakra-ui/react'

// Toasts sit above the pinned add-item bar (AddItemForm: 75px tall plus the
// bottom safe area) instead of on top of it, so a toast never covers the
// input the user is typing into.
const ADD_ITEM_BAR_CLEARANCE = 'calc(env(safe-area-inset-bottom, 0px) + 84px)'

export const toaster = createToaster({
  placement: 'bottom',
  pauseOnPageIdle: true,
  offsets: {
    top: '1rem',
    right: '1rem',
    left: '1rem',
    bottom: ADD_ITEM_BAR_CLEARANCE,
  },
})

// The single choke point for showing a toast -- nothing else in the app
// should call the Chakra toaster API directly, so the underlying transport
// can be swapped later without touching call sites.
export function notify(message: string, type: 'error' | 'info' = 'info'): void {
  toaster.create({ description: message, type })
}

// A sticky toast with one action button (stays until acted on or dismissed).
// Returns a function that dismisses it, for effect cleanups.
export function notifyWithAction(
  message: string,
  action: { label: string; onClick: () => void },
): () => void {
  const id = toaster.create({
    description: message,
    type: 'info',
    duration: Infinity,
    action,
  })
  return () => toaster.dismiss(id)
}

// How long an undo toast stays before it goes away on its own.
export const UNDO_TOAST_DURATION_MS = 5000

let dismissCurrentUndoToast: (() => void) | undefined

// A toast offering to undo what the user just did. At most one is shown: a
// new one replaces the previous (only the latest action can be undone). Not
// tied to any screen -- it keeps counting down, and its action keeps working,
// wherever the user navigates. Returns a function that dismisses it.
export function notifyUndo(
  message: string,
  action: { label: string; onClick: () => void },
): () => void {
  dismissCurrentUndoToast?.()
  const id = toaster.create({
    description: message,
    type: 'info',
    duration: UNDO_TOAST_DURATION_MS,
    action,
  })
  const dismiss = () => toaster.dismiss(id)
  dismissCurrentUndoToast = dismiss
  return dismiss
}

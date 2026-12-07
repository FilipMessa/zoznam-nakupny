import { useCallback } from 'react'
import { notify, notifyUndo } from '@/lib/toaster'
import { clearDoneItems, restoreDeletedItems } from './itemApi'
import {
  clearedDoneMessage,
  UNDO_FAILED_MESSAGE,
  UNDO_LABEL,
  UNDO_LIST_MISSING_MESSAGE,
} from './itemService'
import type { ClearedDoneItems } from './types'

// Brings back what a clear deleted, from the copies kept in `cleared`. Lists
// that are gone are skipped and reported. Feedback never waits on the writes
// (offline they only finish on reconnect): the Items reappear from the local
// cache at once, and a write the server rejects is reported when it settles.
async function undoClear(cleared: ClearedDoneItems[]): Promise<void> {
  const results = await Promise.allSettled(
    cleared.map(({ listId, items }) => restoreDeletedItems(listId, items)),
  )

  let failed = false
  let missing = false
  const commits: Promise<void>[] = []
  for (const result of results) {
    if (result.status === 'rejected') {
      failed = true
    } else if (result.value.ok) {
      commits.push(result.value.committed)
    } else {
      missing = true
    }
  }

  if (missing) {
    notify(UNDO_LIST_MISSING_MESSAGE, 'error')
  }
  if (failed) {
    notify(UNDO_FAILED_MESSAGE, 'error')
  }
  void Promise.allSettled(commits).then((settled) => {
    // One failure toast, whether or not a read failed too.
    if (!failed && settled.some(({ status }) => status === 'rejected')) {
      notify(UNDO_FAILED_MESSAGE, 'error')
    }
  })
}

// "Vyčistiť kúpené" for one or several Lists, with an undo toast. Deletes the
// done Items of every list in `listIds`; if that deleted anything, shows
// "Vyčistené: N položiek" with a "Vrátiť" action that re-creates them from the
// copies held here in the closure -- nothing is stored, so closing the app
// forgets the undo (ADR 0001: hard delete stands, this is not a trash). The
// toast comes up as soon as the Items are read, not when the deletion is
// acknowledged (see clearDoneItems). `failedMessage` is shown when clearing
// some list fails; what was deleted is still offered back.
export function useClearDone() {
  return useCallback(async (listIds: string[], failedMessage: string) => {
    const results = await Promise.allSettled(
      listIds.map((listId) => clearDoneItems(listId)),
    )

    const cleared: ClearedDoneItems[] = []
    let failed = false
    for (const result of results) {
      if (result.status === 'rejected') {
        failed = true
      } else if (result.value.items.length > 0) {
        cleared.push(result.value)
      }
    }
    if (failed) {
      console.error('Failed to clear done items for one or more lists', results)
      notify(failedMessage, 'error')
    }
    if (cleared.length === 0) {
      return
    }

    const count = cleared.reduce((sum, { items }) => sum + items.length, 0)
    const dismiss = notifyUndo(clearedDoneMessage(count), {
      label: UNDO_LABEL,
      onClick: () => void undoClear(cleared),
    })

    // A deletion the server rejects leaves the Items in place, so there is
    // nothing to bring back once every list's deletion has failed.
    void Promise.allSettled(cleared.map(({ committed }) => committed)).then(
      (settled) => {
        if (settled.some(({ status }) => status === 'rejected')) {
          console.error('Failed to delete done items', settled)
          notify(failedMessage, 'error')
          if (settled.every(({ status }) => status === 'rejected')) {
            dismiss()
          }
        }
      },
    )
  }, [])
}

import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  notifyUndo,
  notifyWithAction,
  toaster,
  UNDO_TOAST_DURATION_MS,
} from '@/lib/toaster'

describe('notifyWithAction', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('creates a sticky info toast carrying the action', () => {
    const create = vi.spyOn(toaster, 'create').mockReturnValue('toast-1')
    const action = { label: 'Obnoviť', onClick: vi.fn() }

    notifyWithAction('Je dostupná nová verzia aplikácie.', action)

    expect(create).toHaveBeenCalledWith({
      description: 'Je dostupná nová verzia aplikácie.',
      type: 'info',
      duration: Infinity,
      action,
    })
  })

  it('returns a function that dismisses exactly that toast', () => {
    vi.spyOn(toaster, 'create').mockReturnValue('toast-1')
    const dismiss = vi.spyOn(toaster, 'dismiss').mockImplementation(() => {})

    const close = notifyWithAction('x', { label: 'y', onClick: () => {} })
    expect(dismiss).not.toHaveBeenCalled()
    close()

    expect(dismiss).toHaveBeenCalledWith('toast-1')
  })
})

describe('notifyUndo', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('creates an info toast carrying the action that goes away after 5 seconds', () => {
    const create = vi.spyOn(toaster, 'create').mockReturnValue('toast-1')
    const action = { label: 'Vrátiť', onClick: vi.fn() }

    notifyUndo('Vyčistené: 2 položky', action)

    expect(UNDO_TOAST_DURATION_MS).toBe(5000)
    expect(create).toHaveBeenCalledWith({
      description: 'Vyčistené: 2 položky',
      type: 'info',
      duration: 5000,
      action,
    })
  })

  it('dismisses the previous undo toast when a new one is shown', () => {
    vi.spyOn(toaster, 'create')
      .mockReturnValueOnce('toast-1')
      .mockReturnValueOnce('toast-2')
    const dismiss = vi.spyOn(toaster, 'dismiss').mockImplementation(() => {})
    const action = { label: 'Vrátiť', onClick: () => {} }

    notifyUndo('first', action)
    // (An undo toast from an earlier test may have been replaced just now.)
    dismiss.mockClear()
    notifyUndo('second', action)

    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(dismiss).toHaveBeenCalledWith('toast-1')
  })

  it('returns a function that dismisses exactly that toast', () => {
    vi.spyOn(toaster, 'create').mockReturnValue('toast-3')
    const dismiss = vi.spyOn(toaster, 'dismiss').mockImplementation(() => {})

    const close = notifyUndo('x', { label: 'y', onClick: () => {} })
    close()

    expect(dismiss).toHaveBeenCalledWith('toast-3')
  })
})

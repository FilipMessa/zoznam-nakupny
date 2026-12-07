import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from '@testing-library/react'
import { render, screen } from '@/test/render'
import { OfflineStrip } from '@/components/OfflineStrip'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('OfflineStrip', () => {
  it('says nothing while online', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)

    render(<OfflineStrip />)

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('shows the offline message when the app starts offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)

    render(<OfflineStrip />)

    expect(screen.getByRole('status')).toHaveTextContent('Ste offline')
  })

  it('appears when the connection drops and goes away when it returns', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    render(<OfflineStrip />)

    act(() => {
      window.dispatchEvent(new Event('offline'))
    })
    expect(screen.getByRole('status')).toHaveTextContent('Ste offline')

    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})

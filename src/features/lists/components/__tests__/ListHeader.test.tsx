import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@/test/render'
import userEvent from '@testing-library/user-event'
import { act } from '@testing-library/react'
import { ListHeader } from '@/features/lists/components/ListHeader'

describe('ListHeader', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the list name', () => {
    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    expect(screen.getByText('Groceries')).toBeInTheDocument()
  })

  it('calls onOpenSwitcher when the switcher trigger is clicked', async () => {
    const onOpenSwitcher = vi.fn()
    const user = userEvent.setup()
    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={onOpenSwitcher}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: /prepnúť zoznam/i }))

    expect(onOpenSwitcher).toHaveBeenCalledTimes(1)
  })

  it('calls onOpenAllLists when the all-lists trigger is clicked', async () => {
    const onOpenAllLists = vi.fn()
    const user = userEvent.setup()
    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={onOpenAllLists}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: /všetky zoznamy/i }))

    expect(onOpenAllLists).toHaveBeenCalledTimes(1)
  })

  it('calls onRenameClick when the rename button is clicked', async () => {
    const onRenameClick = vi.fn()
    const user = userEvent.setup()
    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={onRenameClick}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: /ďalšie možnosti/i }))
    await user.click(screen.getByRole('menuitem', { name: 'Upraviť zoznam' }))

    expect(onRenameClick).toHaveBeenCalledTimes(1)
  })

  it('calls onDeleteClick when the delete-list button is clicked', async () => {
    const onDeleteClick = vi.fn()
    const user = userEvent.setup()
    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={onDeleteClick}
        onSignOut={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: /ďalšie možnosti/i }))
    await user.click(screen.getByRole('menuitem', { name: /zmazať zoznam/i }))

    expect(onDeleteClick).toHaveBeenCalledTimes(1)
  })

  it('calls onSignOut when the sign-out button is clicked', async () => {
    const onSignOut = vi.fn()
    const user = userEvent.setup()
    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={onSignOut}
      />,
    )

    await user.click(screen.getByRole('button', { name: /ďalšie možnosti/i }))
    await user.click(screen.getByRole('menuitem', { name: /odhlásiť sa/i }))

    expect(onSignOut).toHaveBeenCalledTimes(1)
  })

  it('keeps rename, delete and sign-out out of the header until the menu opens', async () => {
    const user = userEvent.setup()
    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /ďalšie možnosti/i }))

    expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(
      ['Upraviť zoznam', 'Odhlásiť sa', 'Zmazať zoznam'],
    )
  })

  // Touch-target polish (Phase 7): every icon action in the header (switcher
  // trigger, all-lists, overflow-menu trigger) must be at least 44px tappable,
  // enforced via the shared `.icon-btn` class (min-width/min-height set from
  // --touch-target in CSS). We assert the class hook only, since jsdom
  // cannot reliably resolve CSS custom properties into computed pixels.
  it('applies the icon-btn touch-target class to every header action button', () => {
    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: /prepnúť zoznam/i })).toHaveClass(
      'icon-btn',
    )
    expect(screen.getByRole('button', { name: /všetky zoznamy/i })).toHaveClass(
      'icon-btn',
    )
    expect(
      screen.getByRole('button', { name: /ďalšie možnosti/i }),
    ).toHaveClass('icon-btn')
  })

  it('shows the connection dot as live when online', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)

    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    expect(screen.getByTitle('Živé spojenie')).toBeInTheDocument()
  })

  it('shows the connection dot as offline when the browser goes offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)

    render(
      <ListHeader
        listName="Groceries"
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    act(() => {
      window.dispatchEvent(new Event('offline'))
    })

    expect(screen.getByTitle('Offline')).toBeInTheDocument()
  })

  it('shows a pending-sync badge when the selected list has not synced yet', () => {
    render(
      <ListHeader
        listName="Groceries"
        pendingSync={true}
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    expect(screen.getByTitle('Zoznam čaká na odoslanie')).toBeInTheDocument()
  })

  it('does not show a pending-sync badge once the selected list has synced', () => {
    render(
      <ListHeader
        listName="Groceries"
        pendingSync={false}
        onOpenSwitcher={vi.fn()}
        onOpenAllLists={vi.fn()}
        onRenameClick={vi.fn()}
        onDeleteClick={vi.fn()}
        onSignOut={vi.fn()}
      />,
    )

    expect(
      screen.queryByTitle('Zoznam čaká na odoslanie'),
    ).not.toBeInTheDocument()
  })
})

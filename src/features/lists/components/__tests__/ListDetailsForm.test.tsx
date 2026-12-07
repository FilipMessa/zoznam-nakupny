import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@/test/render'
import userEvent from '@testing-library/user-event'
import { ListDetailsForm } from '@/features/lists/components/ListDetailsForm'

// Mirrors the InviteCodeForm test conventions (src/features/auth/components/InviteCodeForm.test.tsx):
// disabled while empty/pending, calls the submit callback with the trimmed
// value, and surfaces an error message.
describe('ListDetailsForm', () => {
  it('disables submit until a name is entered', async () => {
    const onSubmit = vi.fn()
    render(
      <ListDetailsForm
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        pending={false}
        error={null}
      />,
    )

    expect(screen.getByRole('button', { name: /vytvoriť/i })).toBeDisabled()

    const user = userEvent.setup()
    await user.type(
      screen.getByRole('textbox', { name: /názov zoznamu/i }),
      'Groceries',
    )

    expect(screen.getByRole('button', { name: /vytvoriť/i })).toBeEnabled()
  })

  it('calls onSubmit with the trimmed list name', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(
      <ListDetailsForm
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        pending={false}
        error={null}
      />,
    )

    await user.type(
      screen.getByRole('textbox', { name: /názov zoznamu/i }),
      '  Groceries  ',
    )
    await user.click(screen.getByRole('button', { name: /vytvoriť/i }))

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Groceries' })
  })

  it('shows a pending state and disables the form while submitting', () => {
    render(
      <ListDetailsForm
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        pending={true}
        error={null}
      />,
    )

    expect(screen.getByRole('button', { name: /vytvoriť/i })).toBeDisabled()
    expect(
      screen.getByRole('textbox', { name: /názov zoznamu/i }),
    ).toBeDisabled()
  })

  it('renders an error message when creation fails', async () => {
    render(
      <ListDetailsForm
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        pending={false}
        error="unknown"
      />,
    )

    await waitFor(() => {
      expect(
        screen.getByText(/niečo sa pokazilo|skúste to znova/i),
      ).toBeInTheDocument()
    })
  })

  it('keeps dialog semantics for assistive tech', () => {
    render(
      <ListDetailsForm
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        pending={false}
        error={null}
      />,
    )

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  it('calls onCancel when the close button is clicked', async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(
      <ListDetailsForm
        onSubmit={vi.fn()}
        onCancel={onCancel}
        pending={false}
        error={null}
      />,
    )

    await user.click(screen.getByRole('button', { name: /zatvoriť/i }))

    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('does not call onCancel when the form content is clicked', async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(
      <ListDetailsForm
        onSubmit={vi.fn()}
        onCancel={onCancel}
        pending={false}
        error={null}
      />,
    )

    await user.click(screen.getByRole('textbox', { name: /názov zoznamu/i }))

    expect(onCancel).not.toHaveBeenCalled()
  })
})

describe('ListDetailsForm — edit', () => {
  it('prefills the input with the current list name', () => {
    render(
      <ListDetailsForm
        initialDetails={{ name: 'Groceries' }}
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
        pending={false}
        error={null}
      />,
    )

    expect(screen.getByRole('textbox', { name: /názov zoznamu/i })).toHaveValue(
      'Groceries',
    )
  })

  it('submits the trimmed, edited name', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(
      <ListDetailsForm
        initialDetails={{ name: 'Groceries' }}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
        pending={false}
        error={null}
      />,
    )

    const input = screen.getByRole('textbox', { name: /názov zoznamu/i })
    await user.clear(input)
    await user.type(input, '  Weekend shop  ')
    await user.click(screen.getByRole('button', { name: 'Modrá' }))
    await user.click(screen.getByRole('button', { name: 'Batoh' }))
    await user.click(screen.getByRole('button', { name: /uložiť/i }))

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Weekend shop',
      color: 'blue',
      icon: 'backpack',
    })
  })

  it('disables submit when the name is cleared to empty', async () => {
    const user = userEvent.setup()
    render(
      <ListDetailsForm
        initialDetails={{ name: 'Groceries' }}
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
        pending={false}
        error={null}
      />,
    )

    const input = screen.getByRole('textbox', { name: /názov zoznamu/i })
    await user.clear(input)

    expect(screen.getByRole('button', { name: /uložiť/i })).toBeDisabled()
  })

  it('disables the form while pending', () => {
    render(
      <ListDetailsForm
        initialDetails={{ name: 'Groceries' }}
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
        pending={true}
        error={null}
      />,
    )

    expect(screen.getByRole('button', { name: /uložiť/i })).toBeDisabled()
    expect(
      screen.getByRole('textbox', { name: /názov zoznamu/i }),
    ).toBeDisabled()
  })

  it('renders an error message when renaming fails', () => {
    render(
      <ListDetailsForm
        initialDetails={{ name: 'Groceries' }}
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
        pending={false}
        error="unknown"
      />,
    )

    expect(screen.getByText(/niečo sa pokazilo/i)).toBeInTheDocument()
  })
})

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@/test/render'
import userEvent from '@testing-library/user-event'
import { AllListsDoneSection } from '@/features/allLists/components/AllListsDoneSection'
import type { DoneItemWithOrigin } from '@/features/allLists/allListsService'
import type { Timestamp } from 'firebase/firestore'

function fakeTimestamp(millis: number): Timestamp {
  return { toMillis: () => millis } as unknown as Timestamp
}

const items: DoneItemWithOrigin[] = [
  {
    listId: 'list-1',
    item: {
      id: 'item-1',
      text: 'mlieko',
      status: 'done',
      activeOrder: null,
      completedAt: fakeTimestamp(1),
      completedBy: 'uid-1',
      createdAt: fakeTimestamp(0),
      createdBy: 'uid-1',
      updatedAt: fakeTimestamp(0),
    },
  },
]

describe('AllListsDoneSection', () => {
  it('names its clear button after all lists and calls onClearAll', async () => {
    const onClearAll = vi.fn()
    const user = userEvent.setup()
    render(
      <AllListsDoneSection
        items={items}
        lists={[]}
        onUncheck={vi.fn()}
        onDelete={vi.fn()}
        onClearAll={onClearAll}
      />,
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Vyčistiť kúpené zo všetkých zoznamov',
      }),
    )

    expect(onClearAll).toHaveBeenCalledTimes(1)
  })
})

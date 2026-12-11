import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { DesktopBridge } from '../../desktop/bridge'
import DatabaseSettings from './DatabaseSettings'

const bridgeWith = (database: Partial<DesktopBridge['database']>): DesktopBridge => ({
  claudeDesktop: { status: vi.fn(), connect: vi.fn() },
  database: { backUp: vi.fn(), restore: vi.fn(), ...database },
})

describe('DatabaseSettings', () => {
  it('is hidden outside the desktop app', () => {
    const { container } = render(<DatabaseSettings bridge={undefined} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('backs up the database and says where the copy went', async () => {
    const user = userEvent.setup()
    const backUp = vi.fn().mockResolvedValue('/data/backups/hunchbench-20261208-120000.db')
    render(<DatabaseSettings bridge={bridgeWith({ backUp })} />)

    await user.click(screen.getByRole('button', { name: 'Back up database' }))

    expect(backUp).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Backed up to /data/backups/hunchbench-20261208-120000.db'
    )
  })

  it('says nothing when the backup is cancelled', async () => {
    const user = userEvent.setup()
    render(<DatabaseSettings bridge={bridgeWith({ backUp: vi.fn().mockResolvedValue(null) })} />)

    await user.click(screen.getByRole('button', { name: 'Back up database' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('starts a restore and shows why it failed', async () => {
    const user = userEvent.setup()
    const restore = vi
      .fn()
      .mockRejectedValue(new Error('notes.txt is not a Hunchbench database backup.'))
    render(<DatabaseSettings bridge={bridgeWith({ restore })} />)

    await user.click(screen.getByRole('button', { name: 'Restore from backup' }))

    expect(restore).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't restore the backup. Something went wrong. Please try again."
    )
  })
})

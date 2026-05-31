import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from './Pagination'

describe('Pagination', () => {
  it('renders nothing when there is one page or fewer', () => {
    render(<Pagination page={1} totalPages={1} onChange={() => {}} />)
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('windows the page numbers around the current page with ellipses', () => {
    render(<Pagination page={6} totalPages={12} onChange={() => {}} />)

    for (const n of ['1', '5', '6', '7', '12']) {
      expect(screen.getByRole('button', { name: n })).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: '3' })).toBeNull()
    expect(screen.queryByRole('button', { name: '9' })).toBeNull()
    expect(screen.getAllByText('…')).toHaveLength(2)
  })

  it('marks the active page with aria-current', () => {
    render(<Pagination page={6} totalPages={12} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: '6' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('disables Previous on the first page and Next on the last', () => {
    const { rerender } = render(
      <Pagination page={1} totalPages={5} onChange={() => {}} />,
    )
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled()

    rerender(<Pagination page={5} totalPages={5} onChange={() => {}} />)
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeEnabled()
  })

  it('calls onChange with the clicked page number', async () => {
    const onChange = vi.fn()
    render(<Pagination page={6} totalPages={12} onChange={onChange} />)

    await userEvent.click(screen.getByRole('button', { name: '7' }))
    expect(onChange).toHaveBeenCalledWith(7)
  })

  it('steps with the prev/next arrows', async () => {
    const onChange = vi.fn()
    render(<Pagination page={6} totalPages={12} onChange={onChange} />)

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(onChange).toHaveBeenCalledWith(7)

    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }))
    expect(onChange).toHaveBeenCalledWith(5)
  })
})

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/utils'
import { SearchBar } from './SearchBar'

function setup(overrides: Partial<Parameters<typeof SearchBar>[0]> = {}) {
  const props = {
    initialQuery: '',
    initialLocation: '',
    geoActive: false,
    geoLoading: false,
    onSearch: vi.fn(),
    onUseLocation: vi.fn(),
    onClearLocation: vi.fn(),
    ...overrides,
  }
  renderWithProviders(<SearchBar {...props} />)
  return props
}

describe('SearchBar', () => {
  it('trims query and location before searching', async () => {
    const props = setup()

    await userEvent.type(
      screen.getByLabelText('Search by name or service'),
      '  sport  ',
    )
    await userEvent.type(screen.getByLabelText('Location'), '  Porto  ')
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))

    expect(props.onSearch).toHaveBeenCalledWith('sport', 'Porto')
  })

  it('requests geolocation when the locate button is pressed', async () => {
    const props = setup({ geoActive: false })

    await userEvent.click(screen.getByTitle('Use my location'))

    expect(props.onUseLocation).toHaveBeenCalledOnce()
    expect(props.onClearLocation).not.toHaveBeenCalled()
  })

  it('clears geolocation and disables the location input when geo is active', async () => {
    const props = setup({ geoActive: true })

    const locationInput = screen.getByLabelText('Location')
    expect(locationInput).toBeDisabled()
    expect(locationInput).toHaveAttribute('placeholder', 'Near me')

    await userEvent.click(screen.getByTitle('Clear location'))
    expect(props.onClearLocation).toHaveBeenCalledOnce()
  })
})

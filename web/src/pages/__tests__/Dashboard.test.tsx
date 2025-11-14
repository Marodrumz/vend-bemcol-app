import { render, screen } from '@testing-library/react'
import React from 'react'
import Dashboard from '../Dashboard'

test('renders dashboard cards', () => {
  render(<Dashboard/>)
  expect(screen.getByText(/Buy Token/i)).toBeInTheDocument()
})

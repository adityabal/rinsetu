import React from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <p className="font-display text-6xl font-semibold text-navy-800">404</p>
      <p className="mt-2 text-ink-500">This page doesn’t exist.</p>
      <Link to="/" className="mt-6"><Button>Back to home</Button></Link>
    </div>
  )
}

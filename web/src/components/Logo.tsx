import { HeartHandshake } from 'lucide-react'

interface LogoProps {
  className?: string
}

export function Logo({ className = '' }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <HeartHandshake className="size-6" aria-hidden="true" />
      <span className="text-xl font-semibold tracking-tight">nutrium</span>
    </span>
  )
}

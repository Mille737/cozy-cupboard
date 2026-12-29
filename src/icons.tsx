import type { ReactNode } from 'react'

type IconProps = { className?: string }

function Svg({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function ProduceIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 20c3.5 0 6-2.2 6-6.2 0-4.3-3.3-8.3-6-9.8-2.7 1.5-6 5.5-6 9.8C6 17.8 8.5 20 12 20Z" />
      <path d="M12 4c1.2 2.2 1.4 4.2.8 6" />
    </Svg>
  )
}

export function CondimentsIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M9 4h6l1 4H8L9 4Z" />
      <path d="M8 8h8v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8Z" />
      <path d="M10 12h4" />
    </Svg>
  )
}

export function FridgeIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="6" y="3" width="12" height="18" rx="2" />
      <path d="M6 11h12" />
      <path d="M9 7v2" />
      <path d="M9 14v3" />
    </Svg>
  )
}

export function BakingIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4 14h16l-1.2 6H5.2L4 14Z" />
      <path d="M8 14c0-3 1.8-5 4-5s4 2 4 5" />
      <path d="M9 9c.4-2 2-3.5 3.5-3.5" />
    </Svg>
  )
}

export function GrainsIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 21V7" />
      <path d="M12 8c-3-1.2-5-4-5.5-7 3 .4 5.5 2.8 5.5 6.2Z" />
      <path d="M12 8c3-1.2 5-4 5.5-7-3 .4-5.5 2.8-5.5 6.2Z" />
      <path d="M8 16c-2 .6-3.5 2.4-4 4.5" />
      <path d="M16 16c2 .6 3.5 2.4 4 4.5" />
    </Svg>
  )
}

export function CannedIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <ellipse cx="12" cy="6" rx="6" ry="2.2" />
      <path d="M6 6v12c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2V6" />
      <path d="M6 12c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2" />
    </Svg>
  )
}

export function FreezerIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 3v18" />
      <path d="M12 8l-3.5-2" />
      <path d="M12 8l3.5-2" />
      <path d="M12 12l-4 1" />
      <path d="M12 12l4 1" />
      <path d="M12 16l-3.5 2.2" />
      <path d="M12 16l3.5 2.2" />
    </Svg>
  )
}

export function HouseholdIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" />
    </Svg>
  )
}

export function CupboardIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="4" y="3" width="16" height="18" rx="1.5" />
      <path d="M12 3v18" />
      <path d="M8 12h.01" />
      <path d="M16 12h.01" />
    </Svg>
  )
}

export function BasketIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M5 9h14l-1.2 10H6.2L5 9Z" />
      <path d="M8 9V7a4 4 0 0 1 8 0v2" />
    </Svg>
  )
}

export function ForkIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M8 3v7" />
      <path d="M12 3v7" />
      <path d="M16 3v7" />
      <path d="M8 10c0 2.2 1.8 4 4 4s4-1.8 4-4" />
      <path d="M12 14v7" />
    </Svg>
  )
}

export function PlusIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </Svg>
  )
}

export function CloseIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </Svg>
  )
}

export function PencilIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12.5 6.5 17.5 11.5" />
      <path d="M4 20h4.5L19 9.5 14.5 5 4 15.5V20Z" />
    </Svg>
  )
}

export function CheckIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M5 12.5 9.5 17 19 7" />
    </Svg>
  )
}

export function ChevronIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M6 9l6 6 6-6" />
    </Svg>
  )
}

export function ChecklistIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M9.5 6.5H19" />
      <path d="M9.5 12H19" />
      <path d="M9.5 17.5H19" />
      <path d="M4.5 6.5l1.2 1.2 2-2.2" />
      <path d="M4.5 12l1.2 1.2 2-2.2" />
      <circle cx="5.8" cy="17.5" r="1.2" />
    </Svg>
  )
}

const CATEGORY_ICONS: Record<string, (props: IconProps) => ReactNode> = {
  produce: ProduceIcon,
  condiments: CondimentsIcon,
  fridge: FridgeIcon,
  baking: BakingIcon,
  grains: GrainsIcon,
  canned: CannedIcon,
  freezer: FreezerIcon,
  household: HouseholdIcon,
}

export function CategoryIcon({
  id,
  className,
}: {
  id: string
  className?: string
}) {
  const Icon = CATEGORY_ICONS[id] ?? CupboardIcon
  return <Icon className={className} />
}

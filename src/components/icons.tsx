import type { SVGProps } from 'react'

const base = {
  width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
} as const

type P = SVGProps<SVGSVGElement>

export const BookIcon = (p: P) => (
  <svg {...base} {...p}><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" /></svg>
)
export const ListIcon = (p: P) => (
  <svg {...base} {...p}><path d="M3 6l2 2 4-4" /><path d="M3 16l2 2 4-4" /><path d="M13 6h8" /><path d="M13 12h8" /><path d="M13 18h8" /></svg>
)
export const ScanIcon = (p: P) => (
  <svg {...base} {...p}><path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 12h10" /></svg>
)
export const BackIcon = (p: P) => (
  <svg {...base} width={20} height={20} {...p}><path d="M15 18l-6-6 6-6" /></svg>
)
export const HeartIcon = ({ filled, ...p }: P & { filled?: boolean }) => (
  <svg {...base} width={20} height={20} fill={filled ? 'currentColor' : 'none'} {...p}>
    <path d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10z" />
  </svg>
)
export const EditIcon = (p: P) => (
  <svg {...base} width={20} height={20} {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
)
export const PlusIcon = (p: P) => (
  <svg {...base} width={18} height={18} strokeWidth={2.4} {...p}><path d="M12 5v14M5 12h14" /></svg>
)
export const MinusIcon = (p: P) => (
  <svg {...base} width={16} height={16} strokeWidth={2.2} {...p}><path d="M5 12h14" /></svg>
)
export const CloseIcon = (p: P) => (
  <svg {...base} width={18} height={18} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>
)
export const ClockIcon = (p: P) => (
  <svg {...base} width={18} height={18} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
)
export const OvenIcon = (p: P) => (
  <svg {...base} width={18} height={18} {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /><path d="M8 14h8" /></svg>
)
export const ThermoIcon = (p: P) => (
  <svg {...base} width={18} height={18} {...p}><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" /></svg>
)
export const PauseIcon = (p: P) => (
  <svg {...base} width={18} height={18} {...p}><path d="M5 12h4M15 12h4" /><circle cx="12" cy="12" r="9" /></svg>
)
export const LinkIcon = (p: P) => (
  <svg {...base} width={18} height={18} {...p}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
)
export const ImageIcon = (p: P) => (
  <svg {...base} width={20} height={20} {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5L5 21" /></svg>
)
export const SearchIcon = (p: P) => (
  <svg {...base} width={20} height={20} {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
)
export const DiceIcon = (p: P) => (
  <svg {...base} width={18} height={18} {...p}>
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </svg>
)
export const ArrowRightIcon = (p: P) => (
  <svg {...base} width={18} height={18} strokeWidth={2.2} {...p}><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
)
export const GripIcon = (p: P) => (
  <svg {...base} width={20} height={20} fill="currentColor" stroke="none" {...p}>
    <circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" />
    <circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" />
  </svg>
)

export const COLOR_OPTIONS = [
  { key: 'red',    badge: 'bg-[#FFEBE6] text-[#BF2600]', dot: 'bg-[#BF2600]', label: '赤' },
  { key: 'blue',   badge: 'bg-[#DEEBFF] text-[#0052CC]', dot: 'bg-[#0052CC]', label: '青' },
  { key: 'green',  badge: 'bg-[#E3FCEF] text-[#006644]', dot: 'bg-[#006644]', label: '緑' },
  { key: 'yellow', badge: 'bg-[#FFFAE6] text-[#974F0C]', dot: 'bg-[#F7B731]', label: '黄' },
  { key: 'purple', badge: 'bg-[#EAE6FF] text-[#403294]', dot: 'bg-[#6554C0]', label: '紫' },
  { key: 'gray',   badge: 'bg-[#F4F5F7] text-[#5E6C84]', dot: 'bg-[#5E6C84]', label: 'グレー' },
] as const

export type ColorKey = typeof COLOR_OPTIONS[number]['key']

export function getCategoryBadgeCls(color: string): string {
  return COLOR_OPTIONS.find(c => c.key === color)?.badge ?? 'bg-[#F4F5F7] text-[#5E6C84]'
}

export type Category = {
  id: string
  name: string
  color: ColorKey
  created_at: string
  project_id: string | null
  sort_order: number
}

export const DEFAULT_CATEGORIES: { name: string; color: ColorKey; sort_order: number }[] = [
  { name: 'バグ',  color: 'red',   sort_order: 0 },
  { name: '機能',  color: 'blue',  sort_order: 1 },
  { name: '改善',  color: 'green', sort_order: 2 },
]

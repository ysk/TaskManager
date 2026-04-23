'use client'

import { useRef, useState, Fragment } from 'react'

export function renderWithMentions(text: string) {
  const parts = text.split(/(@\w+)/g)
  return parts.map((part, i) =>
    /^@\w+$/.test(part)
      ? <span key={i} className="text-[#1f75cb] font-medium">{part}</span>
      : <Fragment key={i}>{part}</Fragment>
  )
}


export type Member = { id: string; email: string; nickname?: string | null }

type Props = {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  className?: string
  members: Member[]
}

export default function MentionTextarea({ value, onChange, placeholder, rows = 4, className, members }: Props) {
  const [mention, setMention]       = useState<{ query: string; start: number } | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const v = e.target.value
    const cursor = e.target.selectionStart ?? v.length
    const before = v.slice(0, cursor)
    const match = before.match(/@(\w*)$/)
    setMention(match ? { query: match[1], start: cursor - match[0].length } : null)
    setActiveIndex(0)
    onChange(v)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!mention || filtered.length === 0) return
    if (e.key === 'Escape') { setMention(null); return }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex(i => (i + 1) % filtered.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex(i => (i - 1 + filtered.length) % filtered.length)
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      if (filtered[activeIndex]) {
        e.preventDefault()
        selectMember(filtered[activeIndex])
      }
    }
  }

  const selectMember = (member: Member) => {
    const handle = member.email.split('@')[0]
    const before = value.slice(0, mention!.start)
    const after = value.slice(mention!.start + 1 + mention!.query.length)
    onChange(before + '@' + handle + ' ' + after)
    setMention(null)
    // フォーカスを戻す
    setTimeout(() => textareaRef.current?.focus(), 0)
  }

  const filtered = mention
    ? members
        .filter(m => {
          const handle = m.email.split('@')[0].toLowerCase()
          const q = mention.query.toLowerCase()
          return handle.startsWith(q) || m.email.toLowerCase().startsWith(q)
        })
        .slice(0, 6)
    : []

  return (
    <div className="relative">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={() => setTimeout(() => setMention(null), 150)}
        placeholder={placeholder}
        rows={rows}
        className={className}
      />
      {mention && filtered.length > 0 && (
        <ul className="absolute z-20 left-0 top-full mt-1 bg-white border border-[#DFE1E6] rounded w-72 max-h-48 overflow-y-auto py-1 shadow-md">
          {filtered.map((m, i) => (
            <li key={m.id}>
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); selectMember(m) }}
                onMouseEnter={() => setActiveIndex(i)}
                className={`w-full text-left px-3 py-2 text-sm flex items-center gap-2.5 transition-colors ${i === activeIndex ? 'bg-[#DEEBFF]' : 'hover:bg-[#F4F5F7]'}`}
              >
                <span className="w-6 h-6 rounded-full bg-[#0052CC] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {m.email[0].toUpperCase()}
                </span>
                <div className="min-w-0">
                  <span className="font-semibold text-[#172B4D]">@{m.email.split('@')[0]}</span>
                  <span className="text-[#5E6C84] ml-1.5 text-xs">{m.email}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

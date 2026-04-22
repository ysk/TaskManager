'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Components } from 'react-markdown'

const MENTION_RE = /(@\w+)/g

function injectMentions(text: string): React.ReactNode[] {
  const parts = text.split(MENTION_RE)
  return parts.map((part, i) =>
    MENTION_RE.test(part)
      ? <span key={i} className="text-[#0052CC] font-medium bg-[#DEEBFF] px-0.5 rounded">{part}</span>
      : part
  )
}

const components: Components = {
  // インライン要素
  p: ({ children }) => <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#0052CC] hover:underline">
      {children}
    </a>
  ),
  strong: ({ children }) => <strong className="font-bold text-[#172B4D]">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  del: ({ children }) => <del className="line-through text-[#5E6C84]">{children}</del>,
  code: ({ children, className }) => {
    const isBlock = className?.startsWith('language-')
    if (isBlock) return (
      <code className={`${className} block`}>{children}</code>
    )
    return (
      <code className="bg-[#F4F5F7] border border-[#DFE1E6] text-[#DE350B] text-[0.85em] px-1.5 py-0.5 rounded font-mono">
        {children}
      </code>
    )
  },
  pre: ({ children }) => (
    <pre className="bg-[#F4F5F7] border border-[#DFE1E6] rounded p-3 overflow-x-auto text-sm font-mono mb-3 leading-relaxed">
      {children}
    </pre>
  ),
  // ブロック要素
  h1: ({ children }) => <h1 className="text-lg font-bold text-[#172B4D] mt-4 mb-2 pb-1 border-b border-[#DFE1E6]">{children}</h1>,
  h2: ({ children }) => <h2 className="text-base font-bold text-[#172B4D] mt-4 mb-2 pb-1 border-b border-[#F4F5F7]">{children}</h2>,
  h3: ({ children }) => <h3 className="text-sm font-bold text-[#172B4D] mt-3 mb-1.5">{children}</h3>,
  ul: ({ children }) => <ul className="list-disc list-outside pl-5 mb-3 space-y-0.5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal list-outside pl-5 mb-3 space-y-0.5">{children}</ol>,
  li: ({ children }) => <li className="text-sm text-[#172B4D] leading-relaxed">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-[#DFE1E6] pl-4 my-3 text-[#5E6C84] italic">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-[#DFE1E6] my-4" />,
  // GFM テーブル
  table: ({ children }) => (
    <div className="overflow-x-auto mb-3">
      <table className="w-full text-sm border-collapse border border-[#DFE1E6]">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-[#F4F5F7]">{children}</thead>,
  th: ({ children }) => <th className="border border-[#DFE1E6] px-3 py-1.5 text-left font-bold text-[#172B4D]">{children}</th>,
  td: ({ children }) => <td className="border border-[#DFE1E6] px-3 py-1.5 text-[#172B4D]">{children}</td>,
  // GFM タスクリスト
  input: ({ type, checked, disabled }) => {
    if (type === 'checkbox') return (
      <input
        type="checkbox"
        checked={checked}
        readOnly
        disabled={disabled}
        className="mr-1.5 accent-[#0052CC] cursor-default"
      />
    )
    return null
  },
}

type Props = {
  content: string
  className?: string
}

export default function MarkdownContent({ content, className }: Props) {
  // @mention をインライン処理するため、テキストノードを加工するカスタム text レンダラー
  const componentsWithMentions: Components = {
    ...components,
    p: ({ children }) => (
      <p className="mb-3 last:mb-0 leading-relaxed text-sm text-[#172B4D]">
        {processMentionsInChildren(children)}
      </p>
    ),
    li: ({ children }) => (
      <li className="text-sm text-[#172B4D] leading-relaxed">
        {processMentionsInChildren(children)}
      </li>
    ),
  }

  return (
    <div className={`markdown-body text-sm text-[#172B4D] ${className ?? ''}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={componentsWithMentions}>
        {content}
      </ReactMarkdown>
    </div>
  )
}

function processMentionsInChildren(children: React.ReactNode): React.ReactNode {
  if (typeof children === 'string') {
    return injectMentions(children)
  }
  if (Array.isArray(children)) {
    return children.map((child, i) =>
      typeof child === 'string'
        ? <span key={i}>{injectMentions(child)}</span>
        : child
    )
  }
  return children
}

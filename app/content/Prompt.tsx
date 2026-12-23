'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export default function Prompt({ text }: { text: string }) {
  const [status, setStatus] = useState('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('manual')
    }
  }

  return (
    <section className="my-8">
      <button className="flex min-h-13 w-full items-center justify-center gap-2 rounded-lg bg-scarlet font-bold text-paper hover:bg-ink" onClick={copy} aria-live="polite">
        {status === 'copied' ? <><Check size={19} /> Prompt copied</> : <><Copy size={19} /> Copy setup prompt</>}
      </button>
      <p className="mt-3 text-soft" role="status">
        {status === 'manual' ? 'Select the prompt below and copy it manually.' : 'Paste this into a coding agent like Claude Code or Codex on your computer.'}
      </p>
      <p className="mt-4 select-all rounded-lg bg-damp p-5 text-base wrap-anywhere">{text}</p>
    </section>
  )
}

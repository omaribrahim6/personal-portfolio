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
      <button className="key min-h-16! w-full text-xl [--face:var(--color-tomato)] [--side:#8f1f0c] text-bone!" onClick={copy} aria-live="polite">
        {status === 'copied' ? <><Check size={19} /> Prompt copied</> : <><Copy size={19} /> Copy setup prompt</>}
      </button>
      <p className="mt-5 font-medium" role="status">
        {status === 'manual' ? 'Select the prompt below and copy it manually.' : 'Paste this into a coding agent like Claude Code or Codex on your computer.'}
      </p>
      <p className="mt-4 select-all rounded-lg bg-ink p-5 text-base text-bone wrap-anywhere">{text}</p>
    </section>
  )
}

import { useState, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'

/** Puts a document on paper (or PDF) by itself, whatever is on the screen. Render `paper` anywhere on the page. */
export function usePaper() {
  const [sheet, setSheet] = useState<ReactNode>(null)
  const print = async (document_: ReactNode) => {
    flushSync(() => setSheet(document_))
    await document.fonts.ready
    await Promise.all([...document.querySelectorAll<HTMLImageElement>('.print-root img')].map((i) => i.decode().catch(() => {})))
    window.print()
  }
  return [sheet && createPortal(<div className="print-root">{sheet}</div>, document.body), print] as const
}

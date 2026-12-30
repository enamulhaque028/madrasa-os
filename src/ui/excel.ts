// Reads and writes .xlsx files in the browser. An .xlsx is a zip of XML files. Loaded only when needed.
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { Cell, SheetRow } from '@/domain/studentSheet'

const MAX_FILE = 5_000_000
const MAX_UNPACKED = 60_000_000

const parse = (xml: string) => {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('err.excel')
  return doc
}
const tags = (from: Document | Element, name: string) => [...from.getElementsByTagNameNS('*', name)]
/** All text of a cell or shared text, without the reading aids some Asian versions of Excel add. */
const textOf = (el: Element) => tags(el, 't').filter((t) => t.parentElement?.localName !== 'rPh').map((t) => t.textContent ?? '').join('')
const columnOf = (ref: string) => [...ref.replace(/\d+$/, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

/** Rows of the first sheet. Throws an Error whose message is a text key. */
export async function readExcel(file: File): Promise<SheetRow[]> {
  if (file.size > MAX_FILE) throw new Error('err.excelSize')
  let total = 0
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => {
      if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/i.test(f.name)) return false
      total += f.originalSize
      if (total > MAX_UNPACKED) throw new Error('too large')
      return true
    } })
  } catch {
    throw new Error(total > MAX_UNPACKED ? 'err.excelSize' : 'err.excel')
  }
  const open = (name: string) => { const f = files[name]; if (!f) throw new Error('err.excel'); return parse(strFromU8(f)) }
  const book = open('xl/workbook.xml')
  const first = tags(book, 'sheet')[0]
  const link = first && [...first.attributes].find((a) => a.localName === 'id' && a.name !== 'id')?.value
  const target = tags(open('xl/_rels/workbook.xml.rels'), 'Relationship').find((r) => r.getAttribute('Id') === link)?.getAttribute('Target')
  if (!target) throw new Error('err.excel')
  const shared = files['xl/sharedStrings.xml'] ? tags(open('xl/sharedStrings.xml'), 'si').map(textOf) : []
  let line = 0
  return tags(open(target.startsWith('/') ? target.slice(1) : `xl/${target}`), 'row').map((row) => {
    line = Number(row.getAttribute('r')) || line + 1
    const cells: Cell[] = []
    let at = -1
    for (const c of tags(row, 'c')) {
      const ref = c.getAttribute('r')
      at = ref ? columnOf(ref) : at + 1
      const type = c.getAttribute('t')
      const raw = tags(c, 'v')[0]?.textContent ?? ''
      cells[at] = type === 's' ? (shared[Number(raw)] ?? '') : type === 'inlineStr' ? textOf(c) : type === 'e' ? '' : type || raw === '' ? raw : Number(raw)
    }
    return { n: line, cells: Array.from(cells, (v) => v ?? '') }
  })
}

export type Column = { title: string; width: number; kind?: 'text' | 'number' | 'date'; /** Choices offered in a drop-down. */ choices?: string[]; /** Shown when the cell is selected. */ hint?: string }

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const MAIN = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const letter = (i: number): string => (i < 26 ? '' : letter(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26))
const STYLE = { text: 2, number: 0, date: 3 } as const
const serial = (iso: string) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000

/** One sheet with a bold, fixed title row. Dates are given as YYYY-MM-DD and become real Excel dates. */
export function makeExcel(name: string, listName: string, columns: Column[], rows: Cell[][]): Blob {
  const cell = (v: Cell, r: number, c: number, style: number) => {
    const at = `r="${letter(c)}${r}" s="${style}"`
    if (v === '') return ''
    if (typeof v === 'number') return `<c ${at}><v>${v}</v></c>`
    if (style === STYLE.date) return `<c ${at}><v>${serial(v)}</v></c>`
    return `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
  }
  const lists = columns.flatMap((c, i) => (c.choices?.length ? [{ i, values: c.choices }] : []))
  const checks = columns.flatMap((c, i) => {
    const where = `sqref="${letter(i)}2:${letter(i)}1001"`
    const hint = c.hint ? ` showInputMessage="1" prompt="${esc(c.hint)}"` : ''
    const at = lists.findIndex((l) => l.i === i)
    if (at >= 0) return `<dataValidation type="list" allowBlank="1"${hint} ${where}><formula1>'${esc(listName)}'!$${letter(at)}$1:$${letter(at)}$${lists[at]!.values.length}</formula1></dataValidation>`
    return hint ? `<dataValidation allowBlank="1"${hint} ${where}/>` : []
  })
  const main = `${HEAD}<worksheet ${MAIN}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" customWidth="1" style="${STYLE[c.kind ?? 'text']}"/>`).join('')}</cols><sheetData>`
    + `<row r="1" ht="24" customHeight="1">${columns.map((c, i) => cell(c.title, 1, i, 1)).join('')}</row>`
    + rows.map((row, r) => `<row r="${r + 2}">${row.map((v, c) => cell(v, r + 2, c, STYLE[columns[c]!.kind ?? 'text'])).join('')}</row>`).join('')
    + `</sheetData>${checks.length ? `<dataValidations count="${checks.length}">${checks.join('')}</dataValidations>` : ''}</worksheet>`
  const longest = Math.max(0, ...lists.map((l) => l.values.length))
  const choices = `${HEAD}<worksheet ${MAIN}><sheetData>${Array.from({ length: longest }, (_, r) => `<row r="${r + 1}">${lists.map((l, c) => cell(l.values[r] ?? '', r + 1, c, 2)).join('')}</row>`).join('')}</sheetData></worksheet>`
  const names = lists.length ? [name, listName] : [name]
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
  const files: Record<string, string> = {
    '[Content_Types].xml': `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${HEAD}<workbook ${MAIN} xmlns:r="${REL}"><sheets>${names.map((s, i) => `<sheet name="${esc(s)}" sheetId="${i + 1}"${i ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId9" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    // Cell styles: 0 plain, 1 title, 2 text (keeps the first 0 of a phone number), 3 date.
    'xl/styles.xml': `${HEAD}<styleSheet ${MAIN}><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F6B4C"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': main,
    ...(lists.length && { 'xl/worksheets/sheet2.xml': choices }),
  }
  const zip = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])))
  return new Blob([zip as BlobPart], { type: `${type}.sheet` })
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

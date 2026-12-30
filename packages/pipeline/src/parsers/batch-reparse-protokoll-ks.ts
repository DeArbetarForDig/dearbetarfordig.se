/**
 * Batch parse all KS protocols.
 *
 * Usage: npx tsx batch-reparse-protokoll-ks.ts [--only-new]
 *   --only-new  skip meetings that already have data/graf/ks-{datum}.json
 */
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { årSedan } from '../ar'

const DATA_DIR = join(import.meta.dirname, '../../../../data')
const TMP_DIR = join(import.meta.dirname, '../../../../.tmp')
const PARSER = join(import.meta.dirname, 'parse-protokoll-ks.ts')

mkdirSync(TMP_DIR, { recursive: true })

// Kommunen namnger filerna olika: "Protokoll_20261104.pdf", "Protokoll_ 20260318.pdf",
// "Protokoll_20261014.pub.pdf", "Protokoll Kommunstyrelsen 20260218_Bortredigerad.pdf",
// "Protokoll_20261125_signerad.pub.pdf", "Protokoll_20261111_.signerad.pub.pdf".
// Inte Snabbprotokoll, och inte _OJ (omedelbart justerade paragrafer, en delmängd).
const ÄR_PROTOKOLL =
  /^protokoll[_ ]+(kommunstyrelsen )?\d+(_?\.?signerad)?(\.pub|_bortredigerad)?\.pdf$/i

function getProtokollUrls(): Array<{ datum: string; url: string }> {
  const urls: Array<{ datum: string; url: string }> = []
  for (const year of årSedan(2024)) {
    const path = join(DATA_DIR, `beslut/ks-handlingar-${year}.json`)
    if (!existsSync(path)) continue
    const data = JSON.parse(readFileSync(path, 'utf-8'))
    for (const s of data.sammanträden) {
      for (const h of s.handlingar) {
        if (ÄR_PROTOKOLL.test(h.titel)) {
          urls.push({ datum: s.datum, url: h.url })
        }
      }
    }
  }
  return urls
}

async function main() {
  const onlyNew = process.argv.includes('--only-new')
  const protocols = getProtokollUrls().filter(
    ({ datum }) => !onlyNew || !existsSync(join(DATA_DIR, `graf/ks-${datum}.json`)),
  )
  console.log(`📄 Batch parse KS: ${protocols.length} protokoll\n`)

  let ok = 0
  let fail = 0

  for (const { datum, url } of protocols) {
    const pdfPath = join(TMP_DIR, `ks-protokoll-${datum}.pdf`)

    if (!existsSync(pdfPath) || readFileSync(pdfPath, 'utf-8').startsWith('<!DOCTYPE')) {
      try {
        execSync(`curl -sL '${url}' -o "${pdfPath}"`, { timeout: 30000 })
      } catch {
        console.log(`  ✗ ${datum} — download failed`)
        fail++
        continue
      }
    }

    const header = readFileSync(pdfPath, 'utf-8').slice(0, 5)
    if (!header.startsWith('%PDF')) {
      console.log(`  ✗ ${datum} — not a PDF`)
      fail++
      continue
    }

    try {
      const out = execSync(`npx tsx "${PARSER}" "${pdfPath}" "${datum}"`, {
        encoding: 'utf-8',
        timeout: 60000,
        cwd: join(import.meta.dirname, '../../../..'),
      })
      const nodesMatch = out.match(/Nodes: (\d+)/)
      const närvMatch = out.match(/Närvarande: (\d+)/)
      console.log(
        `  ✓ ${datum} — ${nodesMatch?.[1] || '?'} nodes, ${närvMatch?.[1] || '0'} närvarande`,
      )
      ok++
    } catch {
      console.log(`  ✗ ${datum} — parse error`)
      fail++
    }
  }

  console.log(`\n✅ Done: ${ok} ok, ${fail} failed`)
}

main().catch(console.error)

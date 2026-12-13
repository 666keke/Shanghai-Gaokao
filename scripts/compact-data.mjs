// Build public/data.min.json from public/data.json.
//
// data.json repeats 12 long Chinese keys on each of ~8k records (≈3 MB). The compact file
// stores a university table plus one short array per record (trailing nulls dropped), and
// lib/data.ts expands it back into identical AdmissionRecord objects (组名 = 院校名(组号)).
// Runs before `dev` and `build`; it verifies the round trip before writing.
//
// Universities that changed short name (data-sources/university-renames.json) are written under
// their current name, so the site shows one continuous history; data.json keeps the official names.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const official = JSON.parse(readFileSync(`${root}public/data.json`, 'utf8'))
const renames = Object.fromEntries(
  Object.entries(JSON.parse(readFileSync(`${root}data-sources/university-renames.json`, 'utf8'))).filter(([k]) => !k.startsWith('_')),
)
const source = official.map((r) => {
  const uni = renames[r.院校名]
  return uni ? { ...r, 院校名: uni, 组名: `${uni}(${r.组号})` } : r
})
const seen = new Set()
for (const r of source) {
  const key = `${r.组名}|${r.年份}`
  if (seen.has(key)) throw new Error(`Rename collision: ${key}`)
  seen.add(key)
}

// Order matters: lib/data.ts reads the same positions.
const NUMERIC = ['语文数学合计', '外语', '选考最高', '选考次高', '选考最低', '加分', '最低排名']

const unis = Array.from(new Set(source.map((r) => r.院校名)))
const uniIndex = new Map(unis.map((name, i) => [name, i]))

// 投档线 is a string ("436", "580分及以上"); store plain numbers as numbers when that is lossless.
const packCutoff = (v) => (v !== null && /^(0|[1-9]\d*)$/.test(v) ? Number(v) : v)

const rows = source.map((r) => {
  if (r.组名 !== `${r.院校名}(${r.组号})`) throw new Error(`Unexpected group name: ${r.组名}`)
  const row = [uniIndex.get(r.院校名), r.组号, r.年份, packCutoff(r.投档线), ...NUMERIC.map((k) => r[k])]
  while (row.length && row[row.length - 1] === null) row.pop()
  return row
})

const compact = { v: 2, fields: ['院校', '组号', '年份', '投档线', ...NUMERIC], unis, rows }

// Same expansion as lib/data.ts, checked against the source.
const expand = ({ unis, rows }) =>
  rows.map((row) => {
    const at = (i) => (row[i] === undefined ? null : row[i])
    const cutoff = at(3)
    const record = {
      组名: `${unis[row[0]]}(${row[1]})`,
      院校名: unis[row[0]],
      组号: row[1],
      投档线: typeof cutoff === 'number' ? String(cutoff) : cutoff,
    }
    NUMERIC.forEach((k, i) => { record[k] = at(4 + i) })
    record.年份 = row[2]
    return record
  })

const canonical = (r) => JSON.stringify(Object.keys(r).sort().map((k) => [k, r[k]]))
const back = expand(JSON.parse(JSON.stringify(compact)))
if (back.length !== source.length || back.some((r, i) => canonical(r) !== canonical(source[i]))) {
  throw new Error('compact-data: round trip does not match data.json')
}

const text = JSON.stringify(compact)
writeFileSync(`${root}public/data.min.json`, text)
const renamed = official.filter((r) => renames[r.院校名]).length
console.log(`compact-data: ${source.length} records (${renamed} under renamed universities), ${(readFileSync(`${root}public/data.json`).length / 1024).toFixed(0)} KB → ${(text.length / 1024).toFixed(0)} KB`)

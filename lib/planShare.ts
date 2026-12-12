// Share a plan as a self-contained link. The plan travels in the URL fragment (#p=…), which
// browsers never send to a server.
//
// Format "2" (current) is bit-packed against the dataset both sides already have:
//   • a dataset group is a 24-bit FNV-1a fingerprint of its name, resolved against every group
//     in every year (so adding a new data year does not break old links);
//   • a major is a 14-bit fingerprint resolved within that group's own major lists;
//   • custom groups, colliding fingerprints and free-typed majors fall back to UTF-8 text.
// Formats "0"/"1" (JSON, optionally deflated) are still accepted for older links.
import { sanitizeSlots, type PlanSlot } from '../contexts/PlanContext'
import { SUBJECT_KEYS, type AdmissionRecord, type Details } from './admission'

export interface SharedPlan {
  slots: PlanSlot[]
  /** Sharer's rank / year / subjects, when they chose to include them. */
  rank: string | null
  year: number | null
  subjects: string[]
  /** Items that could not be matched to the current data and were dropped. */
  unresolved: number
}

/* -------------------------------------------------------------------------- */
/* Dictionary: fingerprints → names, built from the loaded data                */
/* -------------------------------------------------------------------------- */

const GROUP_BITS = 24
const MAJOR_BITS = 14

function fnv1a(text: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}
const fingerprint = (text: string, bits: number) => fnv1a(text) & ((1 << bits) - 1)

export interface ShareDict {
  /** fingerprint → group name, or null when two groups share a fingerprint. */
  groups: Map<number, string | null>
  majors: (group: string) => Map<number, string | null>
}

function index(names: string[], bits: number) {
  const map = new Map<number, string | null>()
  for (const name of names) {
    const key = fingerprint(name, bits)
    const existing = map.get(key)
    if (existing === undefined) map.set(key, name)
    else if (existing !== name) map.set(key, null)
  }
  return map
}

export function buildShareDict(records: AdmissionRecord[], details: Details): ShareDict {
  const groups = index(Array.from(new Set(records.map((r) => r.组名))), GROUP_BITS)
  const cache = new Map<string, Map<number, string | null>>()
  return {
    groups,
    majors: (group) => {
      let map = cache.get(group)
      if (!map) {
        const entry = details.groups[group]
        const names = Array.from(new Set<string>((entry?.m || []).concat(...Object.values(entry?.h || {}))))
        map = index(names, MAJOR_BITS)
        cache.set(group, map)
      }
      return map
    },
  }
}

/* -------------------------------------------------------------------------- */
/* Bits ↔ base64url characters (6 bits per character, no padding)             */
/* -------------------------------------------------------------------------- */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

class BitWriter {
  private bits: number[] = []
  write(value: number, n: number) {
    for (let i = n - 1; i >= 0; i--) this.bits.push((value >>> i) & 1)
  }
  /** Variable length: 5 payload bits per chunk, 1 continuation bit. */
  writeVar(value: number) {
    const chunks: number[] = []
    do {
      chunks.push(value & 31)
      value = Math.floor(value / 32)
    } while (value > 0)
    for (let i = chunks.length - 1; i >= 0; i--) {
      this.write(i > 0 ? 1 : 0, 1)
      this.write(chunks[i], 5)
    }
  }
  writeText(text: string) {
    const bytes = new TextEncoder().encode(text)
    this.writeVar(bytes.length)
    bytes.forEach((b) => this.write(b, 8))
  }
  toString() {
    let out = ''
    for (let i = 0; i < this.bits.length; i += 6) {
      let v = 0
      for (let j = 0; j < 6; j++) v = (v << 1) | (this.bits[i + j] ?? 0)
      out += ALPHABET[v]
    }
    return out
  }
}

class BitReader {
  private bits: number[] = []
  private at = 0
  constructor(text: string) {
    for (const ch of text) {
      const v = ALPHABET.indexOf(ch)
      if (v < 0) throw new Error('bad character')
      for (let j = 5; j >= 0; j--) this.bits.push((v >> j) & 1)
    }
  }
  read(n: number) {
    if (this.at + n > this.bits.length) throw new Error('truncated')
    let v = 0
    for (let i = 0; i < n; i++) v = v * 2 + this.bits[this.at++]
    return v
  }
  readVar() {
    let v = 0
    for (let guard = 0; guard < 8; guard++) {
      const more = this.read(1)
      v = v * 32 + this.read(5)
      if (!more) return v
    }
    throw new Error('varint too long')
  }
  readText() {
    const length = this.readVar()
    if (length > 400) throw new Error('text too long')
    const bytes = new Uint8Array(length)
    for (let i = 0; i < length; i++) bytes[i] = this.read(8)
    return new TextDecoder().decode(bytes)
  }
}

/* -------------------------------------------------------------------------- */
/* Encode / decode                                                            */
/* -------------------------------------------------------------------------- */

const subjectMask = (list: string[]) => SUBJECT_KEYS.reduce((m, key, i) => (list.includes(key) ? m | (1 << i) : m), 0)
const fromMask = (mask: number) => SUBJECT_KEYS.filter((_, i) => mask & (1 << i))

// Requirement: 0 none · 1 all of mask (和) · 2 any of mask (或) · 3 free text.
function writeReq(w: BitWriter, req: string) {
  if (!req) return w.write(0, 2)
  const any = req.includes('或')
  const parts = req.split(any ? '或' : '和')
  if (parts.every((p) => SUBJECT_KEYS.includes(p))) {
    w.write(any ? 2 : 1, 2)
    w.write(subjectMask(parts), 6)
  } else {
    w.write(3, 2)
    w.writeText(req)
  }
}
function readReq(r: BitReader) {
  const mode = r.read(2)
  if (mode === 0) return ''
  if (mode === 3) return r.readText()
  return fromMask(r.read(6)).join(mode === 2 ? '或' : '和')
}

export function encodePlan(slots: PlanSlot[], query: { rank: string; year: number; subjects: string[] } | undefined, dict: ShareDict) {
  const w = new BitWriter()
  const rank = query && /^[1-9]\d{0,6}$/.test(query.rank) ? Number(query.rank) : 0
  w.write(query ? 1 : 0, 1)
  if (query) {
    w.writeVar(rank)
    w.write(Math.min(127, Math.max(0, query.year - 2000)), 7)
    w.write(subjectMask(query.subjects), 6)
  }
  w.write(slots.length, 5)
  for (const slot of slots) {
    const key = fingerprint(slot.group, GROUP_BITS)
    if (!slot.custom && dict.groups.get(key) === slot.group) {
      w.write(0, 1)
      w.write(key, GROUP_BITS)
    } else if (slot.custom) {
      w.write(1, 1)
      w.write(1, 1)
      w.writeText(slot.custom.university)
      w.writeText(slot.custom.groupNo)
      w.writeVar(slot.custom.rank ?? 0)
      writeReq(w, slot.custom.req)
    } else {
      w.write(1, 1)
      w.write(0, 1)
      w.writeText(slot.group)
    }
    w.write(slot.adjust ? 1 : 0, 1)
    w.write(slot.code ? 1 : 0, 1)
    if (slot.code) {
      const digits = /^\d+$/.test(slot.code)
      w.write(digits ? 1 : 0, 1)
      if (digits) {
        w.writeVar(slot.code.length)
        for (const ch of slot.code) w.write(Number(ch), 4)
      } else {
        w.writeText(slot.code)
      }
    }
    const known = slot.custom ? null : dict.majors(slot.group)
    w.write(slot.majors.length, 3)
    for (const major of slot.majors) {
      const mk = fingerprint(major, MAJOR_BITS)
      if (known && known.get(mk) === major) {
        w.write(0, 1)
        w.write(mk, MAJOR_BITS)
      } else {
        w.write(1, 1)
        w.writeText(major)
      }
    }
  }
  return '2' + w.toString()
}

function decodeV2(body: string, dict: ShareDict): SharedPlan | null {
  const r = new BitReader(body)
  let rank: string | null = null
  let year: number | null = null
  let subjects: string[] = []
  if (r.read(1)) {
    const n = r.readVar()
    rank = n > 0 ? String(n) : null
    year = 2000 + r.read(7)
    subjects = fromMask(r.read(6)).slice(0, 3)
  }
  let unresolved = 0
  const count = r.read(5)
  const raw: unknown[] = []
  for (let i = 0; i < count; i++) {
    let group: string | null = null
    let custom: PlanSlot['custom']
    if (r.read(1) === 0) {
      group = dict.groups.get(r.read(GROUP_BITS)) ?? null
    } else if (r.read(1) === 1) {
      const university = r.readText()
      const groupNo = r.readText()
      const customRank = r.readVar()
      custom = { university, groupNo, rank: customRank || null, req: readReq(r) }
      group = `${university.trim()}(${groupNo.trim() || '自定义'})`
    } else {
      group = r.readText()
    }
    const adjust = r.read(1) === 1
    let code = ''
    if (r.read(1)) {
      if (r.read(1)) {
        const length = r.readVar()
        for (let k = 0; k < length && k < 16; k++) code += String(r.read(4))
      } else {
        code = r.readText()
      }
    }
    const majors: string[] = []
    const majorCount = r.read(3)
    const known = group && !custom ? dict.majors(group) : null
    for (let k = 0; k < majorCount; k++) {
      if (r.read(1) === 0) {
        const name = known?.get(r.read(MAJOR_BITS)) ?? null
        if (name) majors.push(name)
        else unresolved++
      } else {
        majors.push(r.readText())
      }
    }
    if (group) raw.push({ group, majors, adjust, code, custom })
    else unresolved++
  }
  const slots = sanitizeSlots(raw)
  if (!slots.length) return null
  return { slots, rank, year, subjects, unresolved }
}

/* Legacy JSON links ("0" plain, "1" deflated). */
async function decodeLegacy(token: string): Promise<SharedPlan | null> {
  const b64 = token.slice(1).replace(/-/g, '+').replace(/_/g, '/')
  let bytes = Uint8Array.from(atob(b64 + '==='.slice((b64.length + 3) % 4)), (ch) => ch.charCodeAt(0))
  if (token[0] === '1') {
    if (typeof DecompressionStream === 'undefined') return null
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)
    bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  }
  const wire = JSON.parse(new TextDecoder().decode(bytes)) as { v?: number; s?: unknown[]; r?: string; y?: number; j?: string[] }
  if (!wire || wire.v !== 1 || !Array.isArray(wire.s)) return null
  const slots = sanitizeSlots(wire.s.map((t) => {
    if (!Array.isArray(t)) return null
    const custom = Array.isArray(t[4]) ? { university: t[4][0], groupNo: t[4][1], rank: t[4][2], req: t[4][3] } : undefined
    return { group: t[0], majors: t[1], adjust: t[2] !== 0, code: t[3], custom }
  }))
  if (!slots.length) return null
  return {
    slots,
    rank: typeof wire.r === 'string' && /^[1-9]\d{0,6}$/.test(wire.r) ? wire.r : null,
    year: typeof wire.y === 'number' ? wire.y : null,
    subjects: Array.isArray(wire.j) ? wire.j.filter((x): x is string => typeof x === 'string' && SUBJECT_KEYS.includes(x)).slice(0, 3) : [],
    unresolved: 0,
  }
}

export async function decodePlan(token: string, dict: ShareDict): Promise<SharedPlan | null> {
  try {
    if (token[0] === '2') return decodeV2(token.slice(1), dict)
    if (token[0] === '0' || token[0] === '1') return await decodeLegacy(token)
    return null
  } catch {
    return null
  }
}

/** Read "#p=…" from a location hash. */
export function shareTokenFromHash(hash: string) {
  const match = hash.match(/^#p=([0-9A-Za-z_-]+)$/)
  return match ? match[1] : null
}

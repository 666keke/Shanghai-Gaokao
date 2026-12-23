'use client'

import { useEffect, useMemo, useState } from 'react'
import { preload } from 'react-dom'
import type { AdmissionRecord, Details } from './admission'
import { assetPath } from './utils'

// One fetch per file for the whole session, shared across routes.
const pending = new Map<string, Promise<unknown>>()
const loaded = new Map<string, unknown>()

function load<T>(file: string, transform: (json: any) => T = (json) => json): Promise<T> {
  if (!pending.has(file)) {
    const request = fetch(assetPath(file))
      .then((res) => {
        if (!res.ok) throw new Error(`${file}: ${res.status}`)
        return res.json()
      })
      .then((raw) => {
        const json = transform(raw)
        loaded.set(file, json)
        return json
      })
      .catch((error) => {
        pending.delete(file)
        throw error
      })
    pending.set(file, request)
  }
  return pending.get(file) as Promise<T>
}

function useJson<T>(file: string, transform?: (json: any) => T) {
  // In the built page: the browser starts on the data while the scripts are still coming in.
  if (typeof window === 'undefined') preload(assetPath(file), { as: 'fetch', crossOrigin: 'anonymous' })
  const [state, setState] = useState<{ data: T | null; error: boolean }>(() => ({
    data: (loaded.get(file) as T) ?? null,
    error: false,
  }))
  useEffect(() => {
    if (state.data) return
    let alive = true
    load<T>(file, transform).then(
      (data) => alive && setState({ data, error: false }),
      () => alive && setState({ data: null, error: true }),
    )
    return () => {
      alive = false
    }
  }, [file, state.data])
  return state
}

export interface AdmissionData {
  records: AdmissionRecord[]
  years: number[] // newest first
  latestYear: number
  byYear: Map<number, AdmissionRecord[]>
  /** Every year's record of each group, oldest first (used to estimate “580+” cutoffs). */
  byGroup: Map<string, AdmissionRecord[]>
  universities: string[]
  loading: boolean
  error: boolean
}

const indexCache = new WeakMap<AdmissionRecord[], Omit<AdmissionData, 'loading' | 'error'>>()

function indexRecords(records: AdmissionRecord[]) {
  let index = indexCache.get(records)
  if (!index) {
    const byYear = new Map<number, AdmissionRecord[]>()
    const byGroup = new Map<string, AdmissionRecord[]>()
    const universities = new Set<string>()
    for (const record of records) {
      if (!byYear.has(record.年份)) byYear.set(record.年份, [])
      byYear.get(record.年份)!.push(record)
      if (!byGroup.has(record.组名)) byGroup.set(record.组名, [])
      byGroup.get(record.组名)!.push(record)
      universities.add(record.院校名)
    }
    byGroup.forEach((list) => list.sort((a, b) => a.年份 - b.年份))
    const years = Array.from(byYear.keys()).sort((a, b) => b - a)
    index = {
      records,
      years,
      latestYear: years[0] ?? new Date().getFullYear() - 1,
      byYear,
      byGroup,
      universities: Array.from(universities).sort((a, b) => a.localeCompare(b, 'zh-CN')),
    }
    indexCache.set(records, index)
  }
  return index
}

const EMPTY: AdmissionRecord[] = []

/** Positions in data.min.json rows; must match scripts/compact-data.mjs. */
const NUMERIC = ['语文数学合计', '外语', '选考最高', '选考次高', '选考最低', '加分', '最低排名'] as const

/** Expand data.min.json (university table + one array per record) into AdmissionRecords. */
function expandRecords(json: { unis: string[]; rows: (string | number | null)[][] }): AdmissionRecord[] {
  const { unis, rows } = json
  return rows.map((row) => {
    const at = (i: number) => (row[i] === undefined ? null : row[i])
    const university = unis[row[0] as number]
    const cutoff = at(3)
    const record = {
      组名: `${university}(${row[1]})`,
      院校名: university,
      组号: row[1] as string,
      投档线: typeof cutoff === 'number' ? String(cutoff) : cutoff,
      年份: row[2] as number,
    } as AdmissionRecord
    NUMERIC.forEach((key, i) => { record[key] = at(4 + i) as number | null })
    return record
  })
}

/**
 * If the admission data has been requested, resolves once it has arrived (or failed); otherwise
 * null. For deferring non-essential work without triggering the download on pages that skip it.
 */
export function whenDataSettled(): Promise<void> | null {
  const request = pending.get('/data.min.json')
  return request ? request.then(() => undefined, () => undefined) : null
}

export function useAdmissionData(): AdmissionData {
  const { data, error } = useJson<AdmissionRecord[]>('/data.min.json', expandRecords)
  return useMemo(() => ({ ...indexRecords(data ?? EMPTY), loading: !data && !error, error }), [data, error])
}

/** The year to show: the chosen one if the data has it, else the newest (0 means "newest"). */
export function useResolvedYear(selectedYear: number): number {
  const { years, latestYear } = useAdmissionData()
  return years.length && !years.includes(selectedYear) ? latestYear : selectedYear
}

export function useDetails(): Details | null {
  return useJson<Details>('/details.json').data
}

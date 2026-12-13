'use client'

import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { SUBJECT_KEYS, type Tier } from '../lib/admission'

export type SafetyFilter = 'all' | Tier
export type SortKey = 'default' | 'margin' | 'plan'

interface LookupState {
  /** False until saved query state has been restored from storage. */
  hydrated: boolean
  userRanking: string
  setUserRanking: Dispatch<SetStateAction<string>>
  selectedYear: number
  setSelectedYear: Dispatch<SetStateAction<number>>
  subjects: string[]
  setSubjects: Dispatch<SetStateAction<string[]>>
  safetyFilter: SafetyFilter
  setSafetyFilter: Dispatch<SetStateAction<SafetyFilter>>
  searchTerm: string
  setSearchTerm: Dispatch<SetStateAction<string>>
  sortKey: SortKey
  setSortKey: Dispatch<SetStateAction<SortKey>>
}

const LookupContext = createContext<LookupState | undefined>(undefined)
const STORAGE_KEY = 'gaokao_query_v1'

// One query for the whole app: enter your rank once, every page uses it.
export function LookupProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false)
  const [userRanking, setUserRanking] = useState('')
  // 0 = the newest year in the data (resolved by useResolvedYear), so new data years apply by default.
  const [selectedYear, setSelectedYear] = useState(0)
  const [subjects, setSubjects] = useState<string[]>([])
  const [safetyFilter, setSafetyFilter] = useState<SafetyFilter>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('default')

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as { v?: number; rank?: string; year?: number; subjects?: string[] } | null
      if (saved) {
        if (typeof saved.rank === 'string' && /^\d{0,7}$/.test(saved.rank)) setUserRanking(saved.rank)
        // Older saves always stored the then-default 2025; treat that as "newest" so 2026+ data shows.
        const legacyDefault = !saved.v && saved.year === 2025
        if (typeof saved.year === 'number' && saved.year >= 2020 && saved.year <= 2100 && !legacyDefault) setSelectedYear(saved.year)
        if (Array.isArray(saved.subjects)) setSubjects(saved.subjects.filter((s) => SUBJECT_KEYS.includes(s)).slice(0, 3))
      }
    } catch {
      /* storage unavailable or corrupt: start fresh */
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, rank: userRanking, year: selectedYear, subjects }))
    } catch {
      /* ignore */
    }
  }, [hydrated, userRanking, selectedYear, subjects])

  return (
    <LookupContext.Provider
      value={{ hydrated, userRanking, setUserRanking, selectedYear, setSelectedYear, subjects, setSubjects, safetyFilter, setSafetyFilter, searchTerm, setSearchTerm, sortKey, setSortKey }}
    >
      {children}
    </LookupContext.Provider>
  )
}

export function useLookup() {
  const state = useContext(LookupContext)
  if (!state) throw new Error('useLookup must be used within LookupProvider')
  return state
}

'use client'

import { useDeferredValue, useMemo } from 'react'
import { countTiers, groupYearInfo, matchOptions, meetsRequirement, parseRank, type MatchOption, type Tier } from './admission'
import { useAdmissionData } from './data'
import { useLookup } from '../contexts/LookupContext'
import { useSubjectFilter } from '../components/SubjectPicker'

export interface MatchResult {
  rank: number | null
  year: number
  /** Every classified group, including those behind the cutoff (after subject filter). */
  options: MatchOption[]
  counts: Record<Tier, number>
  reachable: number
  universities: number
  /** Groups with a cutoff rank that year (before subject filter). */
  totalGroups: number
  excludedBySubject: number
}

export function useMatch(): MatchResult & { data: ReturnType<typeof useAdmissionData>; subjectFilter: ReturnType<typeof useSubjectFilter> } {
  const data = useAdmissionData()
  const { userRanking, selectedYear } = useLookup()
  const subjectFilter = useSubjectFilter()
  const deferredRanking = useDeferredValue(userRanking)
  const rank = parseRank(deferredRanking)
  const year = data.years.length && !data.years.includes(selectedYear) ? data.latestYear : selectedYear

  const all = useMemo(() => (rank ? matchOptions(data.byYear.get(year) || [], rank, data.byGroup) : []), [data.byYear, data.byGroup, year, rank])

  const options = useMemo(() => {
    if (!subjectFilter.active) return all
    return all.filter((o) => meetsRequirement(groupYearInfo(subjectFilter.details, o.group, year).req, subjectFilter.subjects))
  }, [all, subjectFilter.active, subjectFilter.details, subjectFilter.subjects, year])

  return useMemo(() => {
    const counts = countTiers(options)
    const reachableOptions = options.filter((o) => o.tier !== 'notAdmitted')
    return {
      data,
      subjectFilter,
      rank,
      year,
      options,
      counts,
      reachable: reachableOptions.length,
      universities: new Set(reachableOptions.map((o) => o.university)).size,
      totalGroups: all.length,
      excludedBySubject: all.length - options.length,
    }
  }, [data, subjectFilter, rank, year, options, all.length])
}

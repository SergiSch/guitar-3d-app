import { useCallback, useEffect, useState } from 'react'
import type { ChordId } from '../types/guitar'

const STORAGE_KEY = 'guitar-3d-practice-stats-v1'

export const DAILY_MINUTES_GOAL = 15
export const DAILY_CHANGES_GOAL = 40
export const DAILY_CHORDS_GOAL = 6

export interface StoredPracticeStats {
  lastPracticeDate: string
  streakDays: number
  todaySeconds: number
  todayChanges: number
  todayChords: ChordId[]
  weekActivity: boolean[] // 7 días (L..D)
  chordMastery: Record<ChordId, number>
}

export interface PracticeStatsApi {
  streakDays: number
  todayMinutes: number
  todaySeconds: number
  todayChanges: number
  todayChordsCount: number
  todayChords: readonly ChordId[]
  weekActivity: readonly boolean[]
  chordMastery: Readonly<Record<ChordId, number>>
  recordChordChange: (chordId: ChordId) => void
  recordPracticeTick: (seconds: number, chordId: ChordId) => void
}

function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getWeekdayIndexMonZero(): number {
  // 0 = Lunes ... 6 = Domingo
  return (new Date().getDay() + 6) % 7
}

function createDefaultStats(): StoredPracticeStats {
  const todayIdx = getWeekdayIndexMonZero()
  const weekActivity = Array.from({ length: 7 }, (_, i) => i === todayIdx)

  return {
    lastPracticeDate: getTodayIsoDate(),
    streakDays: 1,
    todaySeconds: 180,
    todayChanges: 12,
    todayChords: ['Em', 'Am'],
    weekActivity,
    chordMastery: {
      Em: 72,
      Am: 64,
      E: 58,
      D: 48,
      G: 42,
      C: 54,
    },
  }
}

function loadInitialStats(): StoredPracticeStats {
  if (typeof window === 'undefined') return createDefaultStats()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultStats()
    const parsed = JSON.parse(raw) as Partial<StoredPracticeStats>
    const fallback = createDefaultStats()
    const today = getTodayIsoDate()

    if (parsed.lastPracticeDate === today) {
      return {
        ...fallback,
        ...parsed,
        chordMastery: {
          ...fallback.chordMastery,
          ...(parsed.chordMastery ?? {}),
        },
      }
    }

    // Nuevo día: calcular si continúa la racha (ayer) o se reinicia a 1
    const prevDate = parsed.lastPracticeDate
      ? new Date(`${parsed.lastPracticeDate}T00:00:00`)
      : null
    const currDate = new Date(`${today}T00:00:00`)
    const diffDays = prevDate
      ? Math.round((currDate.getTime() - prevDate.getTime()) / 86_400_000)
      : 0

    const nextStreak =
      diffDays === 1 ? (parsed.streakDays ?? 1) + 1 : 1
    const todayIdx = getWeekdayIndexMonZero()
    const nextWeek = Array.isArray(parsed.weekActivity) && parsed.weekActivity.length === 7
      ? parsed.weekActivity.map((v, i) => (i === todayIdx ? true : v))
      : fallback.weekActivity

    return {
      lastPracticeDate: today,
      streakDays: nextStreak,
      todaySeconds: 0,
      todayChanges: 0,
      todayChords: [],
      weekActivity: nextWeek,
      chordMastery: {
        ...fallback.chordMastery,
        ...(parsed.chordMastery ?? {}),
      },
    }
  } catch {
    return createDefaultStats()
  }
}

export function usePracticeStats(): PracticeStatsApi {
  const [stats, setStats] = useState<StoredPracticeStats>(loadInitialStats)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats))
    } catch {
      // Ignorar si el almacenamiento está restringido
    }
  }, [stats])

  const recordChordChange = useCallback((chordId: ChordId) => {
    setStats((prev) => {
      const todayIdx = getWeekdayIndexMonZero()
      const hasChord = prev.todayChords.includes(chordId)
      const nextChords = hasChord
        ? prev.todayChords
        : [...prev.todayChords, chordId]
      const nextWeek = prev.weekActivity.map((v, i) =>
        i === todayIdx ? true : v,
      )
      const currentMastery = prev.chordMastery[chordId] ?? 40
      const nextMastery = Math.min(100, currentMastery + 1)

      return {
        ...prev,
        lastPracticeDate: getTodayIsoDate(),
        todayChanges: prev.todayChanges + 1,
        todayChords: nextChords,
        weekActivity: nextWeek,
        chordMastery: {
          ...prev.chordMastery,
          [chordId]: nextMastery,
        },
      }
    })
  }, [])

  const recordPracticeTick = useCallback(
    (seconds: number, chordId: ChordId) => {
      setStats((prev) => {
        const todayIdx = getWeekdayIndexMonZero()
        const hasChord = prev.todayChords.includes(chordId)
        const nextChords = hasChord
          ? prev.todayChords
          : [...prev.todayChords, chordId]
        const nextWeek = prev.weekActivity.map((v, i) =>
          i === todayIdx ? true : v,
        )

        return {
          ...prev,
          lastPracticeDate: getTodayIsoDate(),
          todaySeconds: prev.todaySeconds + seconds,
          todayChords: nextChords,
          weekActivity: nextWeek,
        }
      })
    },
    [],
  )

  return {
    streakDays: stats.streakDays,
    todayMinutes: Math.max(0, Math.round(stats.todaySeconds / 60)),
    todaySeconds: stats.todaySeconds,
    todayChanges: stats.todayChanges,
    todayChordsCount: stats.todayChords.length,
    todayChords: stats.todayChords,
    weekActivity: stats.weekActivity,
    chordMastery: stats.chordMastery,
    recordChordChange,
    recordPracticeTick,
  }
}

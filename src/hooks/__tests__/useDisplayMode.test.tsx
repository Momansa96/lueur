import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useDisplayMode, useStorageAtRisk, isIos, isStandalone } from '../useDisplayMode'

/*
 * Ce que ces tests protegent : la detection qui declenche l'avertissement
 * d'installation sur iOS. Une detection fausse dans un sens masque l'avertissement a
 * quelqu'un dont le journal sera efface sept jours plus tard (D-001) ; fausse dans
 * l'autre, elle harcele une personne qui a deja installe l'application.
 */

type MediaQueryStub = { matches: boolean }

function stubEnvironment({
  standaloneQuery = false,
  safariStandalone = false,
  userAgent = 'Mozilla/5.0 (Linux; Android 13) Chrome/120',
  maxTouchPoints = 5,
}: {
  standaloneQuery?: boolean
  safariStandalone?: boolean
  userAgent?: string
  maxTouchPoints?: number
} = {}) {
  vi.stubGlobal('matchMedia', (query: string): MediaQueryStub & Partial<MediaQueryList> => ({
    matches: query.includes('display-mode: standalone') ? standaloneQuery : false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))

  // jsdom ne definit pas `maxTouchPoints` ni le `standalone` de Safari, et expose
  // `userAgent` sur le prototype : on masque les trois par des proprietes propres,
  // supprimees apres chaque test.
  for (const [property, value] of Object.entries({
    userAgent,
    maxTouchPoints,
    standalone: safariStandalone,
  })) {
    Object.defineProperty(navigator, property, { value, configurable: true })
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  for (const property of ['userAgent', 'maxTouchPoints', 'standalone']) {
    Reflect.deleteProperty(navigator, property)
  }
})

describe('isStandalone', () => {
  it('reconnait le mode standalone via la media query', () => {
    stubEnvironment({ standaloneQuery: true })
    expect(isStandalone()).toBe(true)
  })

  it('reconnait le drapeau non standard de Safari, seul signal fiable sur iOS ancien', () => {
    stubEnvironment({ standaloneQuery: false, safariStandalone: true })
    expect(isStandalone()).toBe(true)
  })

  it('reste faux dans un onglet ordinaire', () => {
    stubEnvironment()
    expect(isStandalone()).toBe(false)
  })
})

describe('isIos', () => {
  it('reconnait un iPhone', () => {
    stubEnvironment({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Version/18.0' })
    expect(isIos()).toBe(true)
  })

  it('reconnait un iPad, qui se declare comme un Mac depuis iPadOS 13', () => {
    stubEnvironment({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      maxTouchPoints: 5,
    })
    expect(isIos()).toBe(true)
  })

  it('ne confond pas un Mac de bureau avec un iPad', () => {
    stubEnvironment({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      maxTouchPoints: 0,
    })
    expect(isIos()).toBe(false)
  })

  it('ne prend pas Android pour iOS', () => {
    stubEnvironment()
    expect(isIos()).toBe(false)
  })
})

describe('useDisplayMode', () => {
  it('rend standalone quand l application est installee', () => {
    stubEnvironment({ standaloneQuery: true })
    const { result } = renderHook(() => useDisplayMode())
    expect(result.current).toBe('standalone')
  })

  it('rend browser dans un onglet', () => {
    stubEnvironment()
    const { result } = renderHook(() => useDisplayMode())
    expect(result.current).toBe('browser')
  })
})

describe('useStorageAtRisk', () => {
  it('signale le risque sur iOS tant que l application n est pas installee', () => {
    stubEnvironment({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)' })
    const { result } = renderHook(() => useStorageAtRisk())
    expect(result.current).toBe(true)
  })

  it('ne signale rien une fois l application installee sur iOS', () => {
    stubEnvironment({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)',
      standaloneQuery: true,
    })
    const { result } = renderHook(() => useStorageAtRisk())
    expect(result.current).toBe(false)
  })

  it("ne signale rien sur Android, ou la suppression des sept jours n'existe pas", () => {
    stubEnvironment()
    const { result } = renderHook(() => useStorageAtRisk())
    expect(result.current).toBe(false)
  })
})

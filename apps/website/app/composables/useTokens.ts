// The token catalog (packages/tokens/dist/tokens.meta.json via /api/tokens), shared by every
// ::tokens block on a page.
export interface ResolvedColor {
  oklch: string
  hex: string
  alpha?: number
}

export interface Token {
  name: string
  tier: 'theme' | 'reference' | 'system' | 'motion'
  type: string
  description?: string
  value: unknown
  css: string
  variants?: Record<string, string>
  themes?: Record<string, string>
  resolved?: Record<string, Record<'light' | 'dark', ResolvedColor>>
}

export interface TokenCatalog {
  available: boolean
  themes: Record<string, string>
  variants: Record<string, string>
  tokens: Token[]
}

export function useTokens() {
  return useFetch<TokenCatalog>('/api/tokens', {
    key: 'tokens',
    default: () => ({ available: false, themes: {}, variants: {}, tokens: [] }),
  })
}

/**
 * The resolved value of a color token for the page's current theme and scheme. Only after the
 * calling component has mounted, so hydration always matches the server.
 */
export function useResolvedColor() {
  const { theme, scheme, ready } = useAppearance()
  const mounted = useMounted()
  return (token: Token | undefined) => {
    if (!mounted.value || !ready.value || !token?.resolved) return undefined
    return token.resolved[theme.value]?.[scheme.value] ?? token.resolved.default?.[scheme.value]
  }
}

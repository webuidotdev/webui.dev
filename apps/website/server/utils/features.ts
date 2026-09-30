// Platform features for ::tiers. The source is tooling/generated/features.json (`pnpm features`,
// a digest of web-features with our polyfill tier, MDN links and reviewed overrides); without it,
// the web-features package itself. Our tier, the fallback note (generic, or for the element or
// pattern whose page lists it) and the grouping come from shared/tiers.ts.
import { groupFeatureIds, noteFor, tierOf, type BaselineTier, type Tier } from '#shared/tiers'

interface GeneratedFeature {
  id: string
  name: string
  description: string
  status: 'high' | 'low' | false
  tier: BaselineTier
  since: { newly: string | null; widely: string | null }
  support: Record<string, string>
  polyfill: string | null
  spec: string[]
  mdn: string[]
  links?: { webstatus?: string; explorer?: string }
  discouraged?: { reason?: string; alternatives?: string[] }
  /** A reviewed correction of web-features (tooling/scripts/features.mjs), with version details. */
  override?: { reason?: string; note?: string; checked?: string }
}

interface WebFeature {
  kind: 'feature' | 'moved' | 'split'
  name?: string
  description?: string
  redirect_target?: string
  spec?: string | string[]
  status?: {
    baseline: 'high' | 'low' | false
    baseline_low_date?: string
    baseline_high_date?: string
    support?: Record<string, string>
  }
  discouraged?: { reason?: string; alternatives?: string[] }
}

export interface PlatformFeature {
  id: string
  found: boolean
  name: string
  description: string
  baseline: BaselineTier
  tier: Tier
  since: { newly: string | null; widely: string | null }
  support: Record<string, string>
  polyfill: string | null
  note?: string
  mdn?: string
  spec?: string
  webstatus: string
  /** Version details behind a reviewed override of web-features. */
  detail?: string
  /** Features of the same group, shown inside this one's row. */
  related?: PlatformFeature[]
}

const polyfills: Record<string, string> = {
  'invoker-commands': 'invokers-polyfill',
  'interest-invokers': 'interestfor',
  'dialog-closedby': 'dialog-closedby-polyfill',
  closewatcher: 'keydown shim',
}

function fromWebFeatures(id: string, all: Record<string, WebFeature>): GeneratedFeature | undefined {
  let data = all[id]
  if (data?.kind === 'moved' && data.redirect_target) data = all[data.redirect_target]
  if (!data || data.kind !== 'feature' || !data.status) return undefined
  const baseline = data.status.baseline
  const tier: BaselineTier = baseline === 'high' ? 'widely' : baseline === 'low' ? 'newly' : polyfills[id] ? 'polyfill' : 'limited'
  return {
    id,
    name: data.name ?? id,
    description: data.description ?? '',
    status: baseline,
    tier,
    since: { newly: data.status.baseline_low_date ?? null, widely: data.status.baseline_high_date ?? null },
    support: data.status.support ?? {},
    polyfill: polyfills[id] ?? null,
    spec: [data.spec ?? []].flat(),
    mdn: [],
    ...(data.discouraged ? { discouraged: data.discouraged } : {}),
  }
}

/**
 * The features behind `ids`, one row per feature or feature group. `context` is the element tag
 * or pattern id whose page lists them, for its own fallback notes.
 */
export async function describeFeatures(ids: string[], context?: string): Promise<{ source: 'generated' | 'web-features'; features: PlatformFeature[] }> {
  const generated = await readCachedJsonAsset<Record<string, GeneratedFeature>>('generated', 'features.json')
  let lookup: (id: string) => GeneratedFeature | undefined
  let source: 'generated' | 'web-features' = 'generated'
  if (generated) {
    lookup = (id) => generated[id]
  } else {
    source = 'web-features'
    const data = (await import('web-features/data.json')).default as unknown as { features: Record<string, WebFeature> }
    lookup = (id) => fromWebFeatures(id, data.features)
  }

  const describe = (id: string): PlatformFeature => {
    const feature = lookup(id)
    const note = noteFor(id, context)
    if (!feature) {
      return {
        id,
        found: false,
        name: id,
        description: '',
        baseline: 'limited',
        tier: tierOf(id, undefined),
        since: { newly: null, widely: null },
        support: {},
        polyfill: null,
        ...(note ? { note } : {}),
        webstatus: `https://webstatus.dev/features/${id}`,
      }
    }
    return {
      id,
      found: true,
      name: feature.name,
      description: feature.description,
      baseline: feature.tier,
      tier: tierOf(id, feature.tier, Boolean(feature.discouraged)),
      since: feature.since,
      support: feature.support,
      polyfill: feature.polyfill,
      ...(note ? { note } : {}),
      ...(feature.mdn[0] ? { mdn: feature.mdn[0] } : {}),
      ...(feature.spec[0] ? { spec: feature.spec[0] } : {}),
      webstatus: feature.links?.webstatus ?? `https://webstatus.dev/features/${id}`,
      ...(feature.override?.note ? { detail: feature.override.note } : {}),
    }
  }
  const features = groupFeatureIds(ids).map(({ id, related }) => ({
    ...describe(id),
    ...(related.length ? { related: related.map(describe) } : {}),
  }))
  return { source, features }
}

// The Custom Elements Manifest that `pnpm manifest` writes to tooling/generated.
export interface ManifestEntry {
  name: string
  description?: string
  summary?: string
  type?: { text?: string }
  default?: string
  attribute?: string
  fieldName?: string
  reflects?: boolean
  readonly?: boolean
  kind?: string
  static?: boolean
  cancelable?: boolean
  parameters?: { name: string; type?: { text?: string }; description?: string }[]
  return?: { type?: { text?: string } }
}

export interface ElementDeclaration {
  kind: string
  name: string
  tagName?: string
  customElement?: boolean
  description?: string
  attributes?: ManifestEntry[]
  members?: ManifestEntry[]
  events?: ManifestEntry[]
  slots?: ManifestEntry[]
  cssParts?: ManifestEntry[]
  cssStates?: ManifestEntry[]
  cssProperties?: ManifestEntry[]
  commands?: ManifestEntry[]
  timelines?: ManifestEntry[]
  platform?: string[]
  anatomy?: { part: string; selector?: string; required?: boolean; description?: string }[]
  status?: string
  activate?: string
  role?: string
  formAssociated?: boolean
}

export interface Manifest {
  schemaVersion: string
  modules?: { declarations?: ElementDeclaration[] }[]
}

export async function elementDeclarations() {
  const manifest = await readJsonAsset<Manifest>('generated', 'custom-elements.json')
  if (!manifest) return undefined
  return (manifest.modules ?? []).flatMap((module) => module.declarations ?? []).filter((declaration) => declaration.customElement && declaration.tagName)
}

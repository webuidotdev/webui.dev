// The package managers code blocks show commands for, in picker order. The choice is global:
// `data-pm` on <html>, set before the first paint (plugins/head.server.ts) and kept in storage.
export const packageManagers = ['npm', 'pnpm', 'yarn', 'bun', 'deno'] as const
export type PackageManagerName = (typeof packageManagers)[number]

export const isPackageManager = (value: unknown): value is PackageManagerName =>
  packageManagers.includes(value as PackageManagerName)

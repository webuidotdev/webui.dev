export interface ElementFolder {
  tag: string
  /** PascalCase class name. */
  name: string
  dir: string
  schema: string
  index: string
  define: string
  component: string | undefined
  playground: string | undefined
  readme: string | undefined
}

export declare const root: string
export declare const elementsDir: string
export declare const generatedDir: string
export declare function pascal(tag: string): string
export declare function kebab(name: string): string
/** Every element folder with a schema.ts, sorted by tag (`_` and `.` folders skipped). */
export declare function discoverElements(): ElementFolder[]
/** Elements that also have index.ts and define.ts. */
export declare function buildableElements(log?: Pick<Console, 'warn'>): ElementFolder[]

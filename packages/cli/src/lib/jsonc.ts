// JSON with comments and trailing commas (the format of tsconfig.json), through confbox.
import { parseJSONC } from 'confbox/jsonc'

export function parseJsonc<T = unknown>(text: string): T {
  return parseJSONC<T>(text.replace(/^﻿/, ''), { allowTrailingComma: true })
}

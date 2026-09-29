// Form association helpers. ElementInternals only stores `File | string | FormData | null` as state,
// so other values round-trip as tagged JSON strings.
const JSON_STATE = '\u0000ui:json\u0000'

export function encodeState(state: unknown): File | string | FormData | null {
  if (state === null || typeof state === 'string' || state instanceof File || state instanceof FormData) return state
  return JSON_STATE + JSON.stringify(state)
}

export function decodeState(state: unknown): unknown {
  return typeof state === 'string' && state.startsWith(JSON_STATE) ? JSON.parse(state.slice(JSON_STATE.length)) : state
}

/** Members that native form controls have and form-associated elements get on their prototype. */
export const FORM_MEMBERS = [
  'form',
  'labels',
  'validity',
  'validationMessage',
  'willValidate',
  'type',
  'name',
  'checkValidity',
  'reportValidity',
] as const

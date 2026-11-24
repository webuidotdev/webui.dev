import { useElement, watchSyncEffect } from '../../../src/index'
import { probe } from './probe'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function fieldProbe() {
  // A value-bearing, form-associated fixture: the value submits with the form and drives validity.
  // A sync effect keeps the form value current in the same task, like a native input.
  const context = useElement<{ value: string; required: boolean }>()
  const record = probe(context.host)
  record.setups++
  record.context = context

  watchSyncEffect(() => {
    const { value, required } = context.props
    context.setFormValue(value, { value })
    if (required && !value) context.setValidity({ valueMissing: true }, 'Fill in this field')
    else context.setValidity({})
  })

  context.onFormReset(() => record.resets++)
  context.onFormStateRestore((state, mode) => record.restores.push([state, mode]))
}

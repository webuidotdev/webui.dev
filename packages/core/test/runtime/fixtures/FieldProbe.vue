<script setup lang="ts">
import { watchSyncEffect } from 'vue'
import { useElement } from '../../../src/index'
import { probe } from './probe'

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
</script>

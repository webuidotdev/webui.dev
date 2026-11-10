<script setup lang="ts">
import { onScopeDispose, useElement, useId } from '../../../src/index'
import { probe } from './probe'

// Renderless: it only records what the element hands to it.
const context = useElement()
const record = probe(context.host)
record.setups++
record.context = context
record.ids.push(useId())

context.on('command', (event) => record.commands.push(event))
context.onCommand('--x', (event) => record.x.push(event))
context.on('beforetoggle', (event) => record.events.push(event))
context.on('toggle', (event) => record.events.push(event))
context.on('interest', (event) => record.events.push(event))
context.onFormReset(() => record.resets++)
context.onFormStateRestore((state, mode) => record.restores.push([state, mode]))
context.expose({ echo: (value: unknown) => value })

// The setup runs synchronously once the element mounts; its scope stops when it unmounts.
record.mounts++
onScopeDispose(() => record.unmounts++)
</script>

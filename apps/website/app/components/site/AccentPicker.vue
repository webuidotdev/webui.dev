<script setup lang="ts">
// The look picker: the accent (hue and chroma sliders) and the type set, in a native popover. The
// whole site re-derives its accent ramp from the two numbers; chroma is capped inside sRGB for the
// hue. The type set is a data-typeface attribute on <html> (app/assets/css/type.css).
const id = useId()
const typeface = ref<TypefaceId>(DEFAULT_TYPEFACE)
// explicit: the defaults are `as const`, which would narrow the state to one literal.
const hue = useState<number>('accent-hue', () => DEFAULT_ACCENT.hue)
const chroma = useState<number>('accent-chroma', () => DEFAULT_ACCENT.chroma)
const limit = computed(() => maxAccentChroma(hue.value))
let sheet: CSSStyleSheet | undefined

function apply() {
  if (import.meta.server) return
  sheet ??= [...document.adoptedStyleSheets].find((entry) => (entry as CSSStyleSheet & { accent?: boolean }).accent) ?? new CSSStyleSheet()
  ;(sheet as CSSStyleSheet & { accent?: boolean }).accent = true
  sheet.replaceSync(accentCss(hue.value, Math.min(chroma.value, limit.value)))
  if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  try {
    const custom = hue.value !== DEFAULT_ACCENT.hue || chroma.value !== DEFAULT_ACCENT.chroma
    if (custom) localStorage.setItem(ACCENT_STORAGE, `${Math.round(hue.value)} ${chroma.value}`)
    else localStorage.removeItem(ACCENT_STORAGE)
  } catch {
    // Storage can be blocked; the accent lasts for this page.
  }
}

onMounted(() => {
  const stored = document.documentElement.dataset.typeface
  if (isTypeface(stored)) typeface.value = stored
  try {
    const [h, c] = (localStorage.getItem(ACCENT_STORAGE) ?? '').split(' ').map(Number)
    if (Number.isFinite(h) && Number.isFinite(c)) {
      hue.value = h!
      chroma.value = c!
    }
  } catch {
    // Keep the default.
  }
})

watch([hue, chroma], apply)
watch(limit, (max) => {
  if (chroma.value > max) chroma.value = max
})

watch(typeface, applyTypeface)

function reset() {
  typeface.value = DEFAULT_TYPEFACE
  hue.value = DEFAULT_ACCENT.hue
  chroma.value = DEFAULT_ACCENT.chroma
}
</script>

<template>
  <div class="accent-picker">
    <button type="button" class="accent-picker-button" data-variant="ghost" :popovertarget="`${id}-panel`" aria-label="Accent and type">
      <span class="accent-picker-swatch" aria-hidden="true" />
    </button>
    <div :id="`${id}-panel`" popover class="accent-picker-panel">
      <p class="accent-picker-title">Accent</p>
      <label :for="`${id}-hue`">Hue <output :for="`${id}-hue`">{{ Math.round(hue) }}°</output></label>
      <input :id="`${id}-hue`" v-model.number="hue" type="range" min="0" max="360" step="1" class="accent-picker-hue">
      <label :for="`${id}-chroma`">Chroma <output :for="`${id}-chroma`">{{ chroma.toFixed(3) }}</output></label>
      <input :id="`${id}-chroma`" v-model.number="chroma" type="range" min="0" :max="limit" step="0.005">
      <p class="accent-picker-note">Capped at {{ limit.toFixed(3) }} so the accent stays inside sRGB at this hue.</p>
      <fieldset class="accent-picker-type">
        <legend>Type</legend>
        <label v-for="face in TYPEFACES" :key="face.id" :data-typeface-sample="face.id" :title="`${face.sans} with ${face.mono}`">
          <input v-model="typeface" type="radio" :name="`${id}-typeface`" :value="face.id">
          {{ face.label }}
        </label>
      </fieldset>
      <button type="button" data-size="sm" @click="reset">Reset</button>
    </div>
  </div>
</template>

<style scoped>
.accent-picker-button {
  inline-size: var(--control-height-sm);
  padding: 0;
}

.accent-picker-swatch {
  inline-size: 1rem;
  block-size: 1rem;
  border-radius: var(--radius-full);
  background-color: var(--color-accent-solid);
  box-shadow: inset 0 0 0 1px var(--color-border-separator);
}

.accent-picker-panel {
  position-area: block-end span-inline-start;
  display: grid;
  gap: var(--space-2);
  inline-size: 16rem;
  margin: var(--space-1) 0;
  padding: var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-xl);
  background-color: var(--material-raised);
  box-shadow: var(--material-edge), var(--shadow-3), var(--shadow-border);
  color: var(--color-text-primary);

  & label {
    display: flex;
    justify-content: space-between;
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
  }

  & output {
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
  }
}

.accent-picker-type {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-1) var(--space-3);
  margin: var(--space-2) 0 0;
  padding: 0;
  border: 0;

  & legend {
    margin-block-end: var(--space-1);
    padding: 0;
    font-weight: var(--weight-semibold);
  }

  & label {
    justify-content: start;
    gap: var(--space-2);
    font-size: var(--text-body);
    font-weight: var(--weight-regular);
    cursor: pointer;
  }
}

/* Each choice is set in its own face. */
.accent-picker-panel:popover-open [data-typeface-sample="geometric"] { font-family: "Geologica Variable", var(--font-sans-system); }
.accent-picker-panel:popover-open [data-typeface-sample="grotesk"] { font-family: "Geist Variable", var(--font-sans-system); }
.accent-picker-panel:popover-open [data-typeface-sample="classic"] { font-family: "Inter Variable", var(--font-sans-system); }
.accent-picker-panel:popover-open [data-typeface-sample="rounded"] { font-family: "Nunito Variable", var(--font-sans-system); }
.accent-picker-panel:popover-open [data-typeface-sample="system"] { font-family: var(--font-sans-system); }

.accent-picker-title {
  margin: 0;
  font-weight: var(--weight-semibold);
}

.accent-picker-note {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
}

/* The hue track shows the wheel it picks from. */
.accent-picker-hue {
  accent-color: var(--color-accent-solid);
}
</style>

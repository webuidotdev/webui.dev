<script setup lang="ts">
// "When to use", generated from the method rules (tooling/method), so the guidance on a page
// can't drift from the method: the situations that choose this entity and why, where not to use
// it, what else those situations choose, and what's planned.
const props = defineProps<{ kind: 'element' | 'pattern' | 'css'; id: string }>()

const guidance = computed(() => guidanceFor({ kind: props.kind, id: props.id }))
const empty = computed(() => !guidance.value.use.length && !guidance.value.avoid.length)
</script>

<template>
  <section v-if="!empty" class="when-to-use" aria-labelledby="when-to-use">
    <h2 id="when-to-use">When to use</h2>
    <ul v-if="guidance.use.length" class="when-to-use-rules" role="list">
      <li v-for="{ job, rule } in guidance.use" :key="rule.id">
        <p class="when-to-use-job">
          <NuxtLink :to="`/method/jobs#${job.id}`">{{ job.question }}</NuxtLink>
          <template v-for="{ question, answer } in describeCondition(job, rule.when)" :key="question">
            <span class="badge" :title="question">{{ answer }}</span>
          </template>
        </p>
        <p>{{ rule.because }}</p>
      </li>
    </ul>

    <template v-if="guidance.avoid.length">
      <h3>Not when</h3>
      <ul class="when-to-use-rules" role="list">
        <li v-for="{ rule, because } in guidance.avoid" :key="rule.id">
          <p>{{ because }}</p>
          <p class="when-to-use-instead">
            Instead:
            <template v-for="(ref, index) in rule.choose" :key="`${ref.kind}:${ref.id}`">
              <span v-if="index">, </span>
              <NuxtLink v-if="hrefOf(ref)" :to="hrefOf(ref)">{{ labelOf(ref) }}</NuxtLink>
              <span v-else>{{ labelOf(ref) }}</span>
            </template>
          </p>
        </li>
      </ul>
    </template>

    <template v-if="guidance.alternatives.length">
      <h3>Alternatives</h3>
      <p class="when-to-use-refs">
        <template v-for="ref in guidance.alternatives" :key="`${ref.kind}:${ref.id}`">
          <NuxtLink v-if="hrefOf(ref)" :to="hrefOf(ref)" class="badge">{{ labelOf(ref) }}</NuxtLink>
          <span v-else class="badge">{{ labelOf(ref) }}</span>
        </template>
      </p>
    </template>

    <template v-if="guidance.planned.length">
      <h3>Planned</h3>
      <p class="when-to-use-refs">
        <NuxtLink v-for="ref in guidance.planned" :key="ref.id" :to="hrefOf(ref)" class="badge" data-tone="info">{{ labelOf(ref) }}</NuxtLink>
      </p>
    </template>
  </section>
</template>

<style scoped>
.when-to-use {
  display: grid;
  gap: var(--space-3);
  margin-block-start: var(--space-8);
}

.when-to-use-rules {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-lg);
    background-color: var(--color-bg-sunken);
  }

  & p {
    margin: 0;
  }
}

.when-to-use-job {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  font-weight: var(--weight-medium);
}

.when-to-use-instead {
  color: var(--color-text-secondary);
}

.when-to-use-refs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>

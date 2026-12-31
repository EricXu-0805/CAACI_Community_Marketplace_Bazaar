<template>
  <view class="search-meant" role="status">
    <text>{{ line }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n'
import type { Meant } from '../search'

// The pages name this component inside lines they have anyway: the mini-program marks the styles of a page by its
// source, in which a block for the web alone leaves its line breaks, and its build has to stay the same.
const LONGEST_TYPED = 30
const props = defineProps<{ pairs: Meant }>()
const { t } = useI18n()
const line = computed(() => {
  const joined = (words: string[]) => [...new Set(words)].join(t('search.meantAnd'))
  const typed = Array.from(joined(props.pairs.map(pair => pair.typed)))
  return t('search.meant', {
    typed: typed.length > LONGEST_TYPED ? `${typed.slice(0, LONGEST_TYPED).join('')}…` : typed.join(''),
    meant: joined(props.pairs.map(pair => pair.meant)),
  })
})
</script>

<style scoped>
.search-meant { padding: 8px 16px; color: var(--ink-soft); font-size: 14px; line-height: 1.5; overflow-wrap: anywhere; }
</style>

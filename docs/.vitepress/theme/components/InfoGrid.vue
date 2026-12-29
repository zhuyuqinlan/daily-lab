<script setup lang="ts">
import { toHref } from '../utils'

export interface InfoGridItem {
  title: string
  desc?: string
  link?: string
  tag?: string
}

const props = withDefaults(
  defineProps<{
    items?: InfoGridItem[]
    cols?: number
  }>(),
  {
    items: () => [],
    cols: 0
  }
)

const gridStyle = props.cols
  ? { gridTemplateColumns: `repeat(${props.cols}, minmax(0, 1fr))` }
  : undefined
</script>

<template>
  <div v-if="props.items && props.items.length" class="kb-infogrid" :style="gridStyle">
    <component
      :is="item.link ? 'a' : 'div'"
      v-for="(item, i) in props.items"
      :key="i"
      class="kb-infogrid__item"
      :href="item.link ? toHref(item.link) : undefined"
    >
      <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
        <span class="kb-infogrid__title">{{ item.title }}</span>
        <span v-if="item.tag" class="kb-badge kb-badge--brand">{{ item.tag }}</span>
      </div>
      <p v-if="item.desc" class="kb-infogrid__desc">{{ item.desc }}</p>
    </component>
  </div>
</template>

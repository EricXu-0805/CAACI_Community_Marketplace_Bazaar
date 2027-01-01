<template>
  <view class="search-next-steps"><slot /></view>
</template>

<style scoped>
/*
 * Only the place of the steps is set here. The buttons come from the market page with the classes of its empty list,
 * so both look the same. As with SearchMeant, a style of its own in the page would change the mini-program build.
 */
.search-next-steps {
  /* The round button back to the top lies 16 to 56 px from the right edge; the other side is as wide, to stay centred. */
  display: flex; flex-direction: column; gap: 8px; padding: 0 60px 20px;
  /* The typed words stand in a button: they wrap, even without a space, where the empty list cuts them. */
  overflow-wrap: anywhere; text-align: center;
}
.search-next-steps :deep(.empty-btn) { margin-top: 0; }
.search-next-steps :deep(.empty-link) { max-width: 100%; }
@media (min-width: 768px) {
  .search-next-steps { flex-direction: row; align-items: center; justify-content: center; gap: 16px; padding: 0 64px 20px; }
  .search-next-steps :deep(.empty-btn) { flex-shrink: 0; }
}
</style>

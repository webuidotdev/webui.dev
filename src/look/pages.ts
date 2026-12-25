// Tells a page transition which way the person is going, so "back" plays in reverse.
globalThis.addEventListener?.('pagereveal', ({ viewTransition }) => {
  const { navigationType, from, entry } = globalThis.navigation?.activation ?? {}
  if (viewTransition && navigationType === 'traverse' && from && entry && entry.index < from.index) {
    viewTransition.types.add('back')
  }
})

export {}

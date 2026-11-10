// The English strings of every element: the source the other packs translate, and the defaults
// elements fall back to. Each element imports only its own file
// (`import * as en from '@ui/core/strings/en/toast-region'`), so a page never downloads another
// element's strings. Placeholders are {name}; numbers are formatted for the language. A plural
// is an object of Intl.PluralRules categories, with `other` always present.
export * from './scroll-carousel'
export * from './toast-region'
export * from './combo-box'
export * from './sheet-view'
export * from './mini-player'
export * from './sortable-list'
export * from './copy-button'
export * from './share-button'
export * from './number-field'
export * from './otp-field'
export * from './range-slider'

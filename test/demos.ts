// Every example in the documentation is also a test. What a reader copies is what was checked.
const files = import.meta.glob<string>(['../src/*/*.md', '../site/pages/*.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

export const demos = Object.entries(files).flatMap(([file, text]) =>
  [...text.matchAll(/```html demo\n([^]*?)\n```/g)].map(([, html], i) => ({
    name: file.split('/').at(-1)!.slice(0, -3),
    example: i ? `example ${i + 1}` : 'the example',
    html: `<main>${html!.replace(/<script[^]*?<\/script>/g, '')}</main>`,
  })),
)

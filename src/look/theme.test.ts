import { expect, test } from 'vite-plus/test'
import { stage } from '../../test/stage.ts'

const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
/** Paints CSS colors one over another, as the screen does, and returns the relative luminance. */
function luminance(...colors: string[]) {
  canvas.clearRect(0, 0, 1, 1)
  for (const color of colors) {
    canvas.fillStyle = color
    canvas.fillRect(0, 0, 1, 1)
  }
  const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
    const share = value / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

test.each(['light', 'dark'])('text is readable in every hue and tone, %s', (scheme) => {
  const $ = stage(`<div id="theme"><i></i></div>`)
  const theme = $('#theme')
  const color = (value: string) => {
    $('i').style.color = value
    return getComputedStyle($('i')).color
  }
  const failed: string[] = []
  for (let hue = 0; hue < 360; hue += 15) {
    theme.style.setProperty('--hue', String(hue))
    for (const tone of ['accent', 'danger', 'success', 'warning', 'neutral']) {
      theme.className = `ui ${scheme} ${tone}`
      const pairs = [
        ['--text', '--bg'],
        ['--text', '--bg', '--well'],
        ['--muted', '--bg'],
        ['--muted', '--surface'],
        ['--muted', '--float'],
        ['--muted', '--bg', '--well'],
        ['--muted', '--surface', '--well'],
        ['--tint', '--bg'],
        ['--tint', '--surface'],
        ['--tint', '--float'],
        ['--tint', '--soft'],
      ].map(([text, ...under]) => [text!, under.map((color) => `var(${color})`)] as const)
      // A pale key lies on a surface.
      const all = [
        ...pairs,
        ['--on-solid', ['var(--solid)']] as const,
        ['--text', ['var(--float)', 'var(--key)']] as const,
        ['--tint', ['var(--float)', 'var(--key)']] as const,
      ]
      for (const [text, under] of all) {
        const ratio = contrast(luminance(color(`var(${text})`)), luminance(...under.map(color)))
        if (ratio < 4.5) failed.push(`${tone} ${hue}: ${text} on ${under.join()} ${ratio.toFixed(2)}`)
      }
    }
  }
  expect(failed).toEqual([])
})

test('your CSS wins without !important', () => {
  const $ = stage('<style>.mine { border-radius: 3px }</style><button class="solid mine">Go</button>')
  expect(getComputedStyle($('button')).borderRadius).toBe('3px')
})

test('a theme inside a theme has its own accent', () => {
  const $ = stage(
    '<button class="solid" id="a">A</button><div class="ui" style="--hue: 155"><button class="solid" id="b">B</button></div>',
  )
  expect(getComputedStyle($('#b')).backgroundColor).not.toBe(getComputedStyle($('#a')).backgroundColor)
})

test('a theme inside a dark part is dark', () => {
  const $ = stage(
    '<div class="dark"><div class="ui" id="inner">A</div></div><div class="light"><div class="ui" id="light">A</div></div>',
  )
  expect(getComputedStyle($('#inner')).colorScheme).toBe('dark')
  expect(getComputedStyle($('#light')).colorScheme).toBe('light')
})

test('nothing outside .ui changes', () => {
  document.body.className = ''
  const $ = stage('<button>A</button><iframe></iframe>')
  const plain = $<HTMLIFrameElement>('iframe').contentDocument!
  plain.body.innerHTML = '<button>A</button>'
  const look = (element: Element) => {
    const { color, backgroundColor, borderRadius, padding, font } = getComputedStyle(element)
    return { color, backgroundColor, borderRadius, padding, font }
  }
  expect(look($('button'))).toEqual(look(plain.querySelector('button')!))
  document.body.className = 'ui'
})

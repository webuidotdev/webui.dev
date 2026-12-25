import { expect, test } from 'vite-plus/test'
import { stage, until } from '../../test/stage.ts'
import { attribute } from './attribute.ts'
import { UIElement } from './element.ts'
import { Signal, effect } from './signal.ts'

class TestCounter extends UIElement {
  static props = { count: Number, label: { type: String, default: 'Likes' }, big: Boolean }
  static styles = ':host { display: block }'
  declare count: number
  declare label: string
  declare big: boolean
  runs = 0

  connectedCallback() {
    super.connectedCallback()
    this.command('--add', (value) => (this.count += Number(value)))
    this.on(document, 'click', () => this.count++)
    this.effect(() => {
      this.runs++
      this.state('some', this.count > 0)
    })
  }
}
TestCounter.define('test-counter')
const counter = (html = '<test-counter></test-counter>') => stage(html)<TestCounter>('test-counter')

test('a property and its attribute are one, with types and defaults', () => {
  const element = counter('<test-counter count="3"></test-counter>')
  expect([element.count, element.label, element.big]).toEqual([3, 'Likes', false])
  element.big = true
  element.count = 5
  expect(element.outerHTML).toBe('<test-counter count="5" big=""></test-counter>')
})

test('an effect runs again when a prop it read changes', () => {
  const element = counter()
  expect(element.matches(':state(some)')).toBe(false)
  element.count = 1
  expect(element.matches(':state(some)')).toBe(true)
  element.label = 'Hearts'
  expect(element.runs).toBe(2)
})

test('answers a command with a value', () => {
  const $ = stage('<test-counter id="c"></test-counter><button command="--add" commandfor="c" value="4">A</button>')
  $('button').dispatchEvent(new MouseEvent('click'))
  expect($<TestCounter>('#c').count).toBe(4)
})

test('listeners and effects end when it leaves', () => {
  const element = counter()
  element.remove()
  document.body.click()
  element.count = 9
  expect(element.runs).toBe(1)
})

test('a property set before the element was defined is kept', () => {
  const early = Object.assign(document.createElement('test-early'), { count: 7 })
  document.body.replaceChildren(early)
  class TestEarly extends TestCounter {}
  TestEarly.define('test-early')
  expect((early as unknown as TestEarly).count).toBe(7)
  expect(early.getAttribute('count')).toBe('7')
})

test('an attribute gets a behavior, now and later, and loses it', async () => {
  const log: string[] = []
  attribute('test-behavior', (element, value, signal) => {
    log.push(`${element.id} ${value}`)
    signal.addEventListener('abort', () => log.push(`${element.id} end`))
  })
  const $ = stage('<p id="a" test-behavior="1"></p>')
  await until(() => log.length === 1)
  $('#a').setAttribute('test-behavior', '2')
  await until(() => log.length === 3)
  $('#a').remove()
  await until(() => log.length === 4)
  expect(log).toEqual(['a 1', 'a end', 'a 2', 'a end'])
})

test('signals: computed values are lazy, effects run once per change', () => {
  const a = new Signal.State(1)
  const double = new Signal.Computed(() => a.get() * 2)
  const seen: number[] = []
  const end = new AbortController()
  effect(() => void seen.push(double.get() + a.get()), end.signal)
  a.set(2)
  a.set(2)
  end.abort()
  a.set(3)
  expect(seen).toEqual([3, 6])
})

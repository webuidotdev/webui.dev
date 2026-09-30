import { describe, expect, it } from 'vitest'
import { firstDemo, flagshipElements } from '#shared/showcase'

const pre = (language: string, code: string) => ['pre', { className: `language-${language} shiki`, code, language, meta: '' }, ['code', {}, code]]

describe('firstDemo', () => {
  it('takes the first ::demo of a page, with its runnable files in order', () => {
    const body = {
      type: 'minimark',
      value: [
        ['p', {}, 'Intro'],
        [
          'demo',
          { title: 'Comments', device: 'phone', align: 'start', padding: 0 },
          pre('html', '<button>Open</button>'),
          pre('css', 'button { color: red }'),
          pre('js', 'console.log(1)'),
          pre('html', '<dialog></dialog>'),
          pre('sh', 'npm install'),
        ],
        ['demo', { title: 'Second' }, pre('html', '<p>No</p>')],
      ],
    }
    expect(firstDemo(body)).toEqual({
      title: 'Comments',
      device: 'phone',
      files: { html: '<button>Open</button>\n\n<dialog></dialog>', css: 'button { color: red }', js: 'console.log(1)' },
      center: false,
      padding: '0px',
    })
  })

  it('finds a demo nested in other content, and centers by default', () => {
    const body = { type: 'minimark', value: [['section', {}, ['demo', { height: 300 }, pre('html', '<p>Hi</p>')]]] }
    expect(firstDemo(body)).toEqual({ files: { html: '<p>Hi</p>' }, center: true })
  })

  it('is undefined for a page without a runnable demo', () => {
    expect(firstDemo({ type: 'minimark', value: [['p', {}, 'Text']] })).toBeUndefined()
    expect(firstDemo({ type: 'minimark', value: [['demo', {}, pre('css', 'a {}')]] })).toBeUndefined()
    expect(firstDemo(null)).toBeUndefined()
    expect(firstDemo({})).toBeUndefined()
  })
})

describe('flagshipElements', () => {
  it('lists the eight flagship elements once each', () => {
    expect(flagshipElements).toHaveLength(8)
    expect(new Set(flagshipElements).size).toBe(8)
  })
})

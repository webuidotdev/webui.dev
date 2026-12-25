import { expect, test, vi } from 'vite-plus/test'
import { point, stage, until, wait } from '../../test/stage.ts'
import { commands } from './command.ts'

test('copies, says so, and goes back', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  const $ = stage(
    '<input id="i" value="abc"><button command="--copy" commandfor="i">Copy<span part="done">Copied</span></button>',
  )
  $('button').click()
  await until(() => $('button').getAttribute('command-state') === 'done')
  expect(write).toHaveBeenCalledWith('abc')
  expect($('[part="done"]').checkVisibility()).toBe(true)
  await until(() => !$('button').hasAttribute('command-state'))
})

test('steps a number inside its limits and tells the form', () => {
  const $ = stage('<input id="n" type="number" value="2" max="3"><button command="--step-up" commandfor="n">+</button>')
  let inputs = 0
  $('input').addEventListener('input', () => inputs++)
  $('button').click()
  $('button').click()
  expect($<HTMLInputElement>('input').value).toBe('3')
  expect(inputs).toBe(1)
})

test('a failed command says so', async () => {
  commands.set('--fail', () => Promise.reject(new Error('no')))
  const $ = stage('<p id="p"></p><button command="--fail" commandfor="p">A</button>')
  $('button').click()
  await until(() => $('button').getAttribute('command-state') === 'failed')
})

test('a command of yours is one line', () => {
  commands.set('--like', (target, value) => target.classList.add(value))
  const $ = stage('<p id="p"></p><button command="--like" commandfor="p" value="liked">A</button>')
  $('button').click()
  expect($('p').className).toBe('liked')
})

test('a stepper goes on while it is held', async () => {
  const $ = stage(
    '<input id="n" type="number" value="1" aria-label="N"><button command="--step-up" commandfor="n">+</button>',
  )
  await wait(0)
  point('pointerdown', $('button'))
  await until(() => $<HTMLInputElement>('#n').valueAsNumber > 3)
  point('pointerup', $('button'))
  const { value } = $<HTMLInputElement>('#n')
  await wait(200)
  expect($<HTMLInputElement>('#n').value).toBe(value)
})

import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage } from '../../test/stage.ts'

test('several with one name take turns, from the keyboard too', async () => {
  const $ = stage(
    '<details name="q" open><summary>A</summary>1</details><details name="q" id="b"><summary>B</summary>2</details>',
  )
  $('#b summary').focus()
  await userEvent.keyboard('{Enter}')
  expect(document.querySelectorAll('[open]')).toHaveLength(1)
  expect($('#b').matches('[open]')).toBe(true)
})

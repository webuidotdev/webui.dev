import { afterEach, describe, expect, expectTypeOf, it } from 'vitest'
import { defineElement } from '../../src/index'
import { encodeState } from '../../src/forms'
import FieldProbe from './fixtures/FieldProbe'
import { probe, uniqueTag } from './fixtures/probe'

afterEach(() => document.body.replaceChildren())

function defineField() {
  const El = defineElement({
    tag: uniqueTag('x-field'),
    formAssociated: true,
    props: {
      value: { type: String, default: '' },
      required: { type: Boolean },
    },
    component: { setup: FieldProbe },
  })
  El.define()
  return El
}

function renderForm() {
  const El = defineField()
  const form = document.createElement('form')
  const label = document.createElement('label')
  label.textContent = 'City'
  label.htmlFor = 'city'
  const el = new El()
  el.id = 'city'
  el.setAttribute('name', 'city')
  el.setAttribute('value', 'kyiv')
  form.append(label, el)
  document.body.append(form)
  return { El, form, el, label, record: probe(el) }
}

describe('form association', () => {
  it('declares formAssociated and exposes native-like form members', () => {
    const { El, form, el, label } = renderForm()
    expect(El.formAssociated).toBe(true)
    expect(el.form).toBe(form)
    expect([...el.labels]).toEqual([label])
    expect(el.name).toBe('city')
    expect(el.type).toBe(El.tag)
    expect(el.willValidate).toBe(true)
    expectTypeOf(el.form).toEqualTypeOf<HTMLFormElement | null>()
    expectTypeOf(el.value).toEqualTypeOf<string>()
  })

  it('submits the value with the form', () => {
    const { form, el } = renderForm()
    expect(new FormData(form).get('city')).toBe('kyiv')
    el.value = 'lviv'
    expect(new FormData(form).get('city')).toBe('lviv')
    el.name = 'town'
    expect(el.getAttribute('name')).toBe('town')
    expect(new FormData(form).get('town')).toBe('lviv')
  })

  it('resets to the default value and runs the reset callbacks', () => {
    const { form, el, record } = renderForm()
    el.value = 'odesa'
    form.reset()
    expect(el.value).toBe('kyiv')
    expect(record.resets).toBe(1)
    expect(new FormData(form).get('city')).toBe('kyiv')
    // After a reset the attribute drives the value again.
    el.setAttribute('value', 'dnipro')
    expect(el.value).toBe('dnipro')
  })

  it('reports validity through ElementInternals', () => {
    const { form, el } = renderForm()
    expect(el.checkValidity()).toBe(true)
    el.required = true
    el.value = ''
    expect(el.checkValidity()).toBe(false)
    expect(el.validity.valueMissing).toBe(true)
    expect(el.validationMessage).toBe('Fill in this field')
    expect(form.checkValidity()).toBe(false)
    expect(el.matches(':invalid')).toBe(true)
    el.value = 'kharkiv'
    expect(el.checkValidity()).toBe(true)
    expect(form.checkValidity()).toBe(true)
  })

  it('restores state, decoding non-string state values', () => {
    const { el, record } = renderForm()
    const restore = (el as unknown as { formStateRestoreCallback(state: unknown, mode: string): void })
      .formStateRestoreCallback
    restore.call(el, encodeState({ value: 'poltava' }), 'restore')
    restore.call(el, 'plain', 'autocomplete')
    expect(record.restores).toEqual([
      [{ value: 'poltava' }, 'restore'],
      ['plain', 'autocomplete'],
    ])
  })

  it('is excluded from the form data when disabled by a fieldset', () => {
    const { form, el } = renderForm()
    const fieldset = document.createElement('fieldset')
    form.append(fieldset)
    fieldset.append(el)
    fieldset.disabled = true
    expect(el.matches(':disabled')).toBe(true)
    expect(new FormData(form).has('city')).toBe(false)
  })
})

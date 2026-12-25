// @vitest-environment jsdom
import { animations } from '@tamagui/config/v5-css';
import { defaultConfig } from '@tamagui/config/v6';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { createTamagui, TamaguiProvider } from 'tamagui';
import { afterEach, expect, it, vi } from 'vitest';
import type { JSONSchema } from '../../schema/types';
import type { UiSchema } from '../../schema/ui';
import { SchemaForm } from '../index';

const config = createTamagui({ ...defaultConfig, animations });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderForm(
  properties: Record<string, JSONSchema>,
  uiSchema?: UiSchema,
  required?: string[],
) {
  const onSubmit = vi.fn();
  render(
    <TamaguiProvider config={config} defaultTheme="light">
      <SchemaForm
        schema={{ type: 'object', properties, ...(required && { required }) } as JSONSchema}
        {...(uiSchema && { uiSchema })}
        onSubmit={onSubmit}
      />
    </TamaguiProvider>,
  );
  return onSubmit;
}

const describedBy = (label: string) =>
  screen.getByLabelText(label).getAttribute('aria-describedby')?.split(' ') ?? [];

it('shows a prefix and suffix that are not part of the value', () => {
  const onSubmit = renderForm(
    { rent: { type: 'number', title: 'Rent' }, site: { type: 'string', title: 'Site' } },
    {
      rent: { 'ui:options': { prefix: '₹', suffix: '/ month' } },
      site: { 'ui:options': { prefix: createElement('i', null, 'icon') } },
    },
  );
  expect(describedBy('Rent').map((id) => document.getElementById(id)?.textContent)).toEqual([
    '₹',
    '/ month',
  ]);
  expect(screen.getByText('icon').tagName).toBe('I');

  fireEvent.change(screen.getByLabelText('Rent'), { target: { value: '5000' } });
  fireEvent.change(screen.getByLabelText('Site'), { target: { value: 'example.com' } });
  fireEvent.click(screen.getByText('Submit'));
  expect(onSubmit).toHaveBeenCalledWith({ rent: 5000, site: 'example.com' });
});

it('ignores empty prefixes and keeps the error description next to a real one', () => {
  renderForm(
    { a: { type: 'string', title: 'A' }, b: { type: 'number', title: 'B' } },
    { a: { 'ui:options': { prefix: '' } }, b: { 'ui:options': { suffix: 'sqft' } } },
    ['a', 'b'],
  );
  expect(describedBy('A *')).toEqual([]);
  fireEvent.click(screen.getByText('Submit'));
  expect(describedBy('A *')).toEqual(['root_a__errors']);
  expect(describedBy('B *')).toEqual(['root_b__suffix', 'root_b__errors']);
  for (const id of describedBy('B *')) expect(document.getElementById(id)).toBeTruthy();
});

it('turns auto-capitalisation off for email and url', () => {
  renderForm({
    email: { type: 'string', title: 'Email', format: 'email' },
    url: { type: 'string', title: 'Url', format: 'uri' },
    name: { type: 'string', title: 'Name' },
  });
  expect(screen.getByLabelText('Email').getAttribute('autocapitalize')).toBe('off');
  expect(screen.getByLabelText('Url').getAttribute('autocapitalize')).toBe('off');
  expect(screen.getByLabelText('Name').getAttribute('autocapitalize')).toBeNull();
});

it('marks a select with errors as invalid', () => {
  renderForm({ plan: { type: 'string', title: 'Plan', enum: ['free', 'pro'] } }, undefined, [
    'plan',
  ]);
  const trigger = () => document.querySelector('[aria-label="Plan"]');
  expect(trigger()?.getAttribute('aria-invalid')).toBeNull();
  fireEvent.click(screen.getByText('Submit'));
  expect(trigger()?.getAttribute('aria-invalid')).toBe('true');
});

it('keeps options with the same label apart', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  const oneOf = [
    { const: 1, title: 'Test Tower' },
    { const: 2, title: 'Test Tower' },
  ];
  const onSubmit = renderForm(
    {
      select: { title: 'Select', oneOf },
      radio: { title: 'Radio', oneOf },
      checks: { type: 'array', title: 'Checks', uniqueItems: true, items: { oneOf } },
    },
    { radio: { 'ui:widget': 'radio' } },
  );
  fireEvent.click(document.getElementById('root_radio__1') as HTMLElement);
  fireEvent.click(document.getElementById('root_checks__1') as HTMLElement);
  fireEvent.click(screen.getByText('Submit'));
  expect(onSubmit).toHaveBeenCalledWith({ radio: 2, checks: [2] });
  const duplicateKeys = consoleError.mock.calls.filter(([m]) => String(m).includes('same key'));
  expect(duplicateKeys).toEqual([]);
});

it('does not let the browser button padding squash the radio dot', () => {
  renderForm(
    { plan: { type: 'string', enum: ['free', 'pro'] } },
    { plan: { 'ui:widget': 'radio' } },
  );
  const item = document.getElementById('root_plan__0') as HTMLElement;
  expect(item.tagName).toBe('BUTTON');
  expect(getComputedStyle(item).paddingLeft).toBe('0px');
});

import { useCallback } from 'react';
import { TextArea } from 'tamagui';
import type { Widget, WidgetProps } from '../../registry/types';
import { inputProps, WidgetInput } from './input';

type InputType = 'text' | 'password' | 'email' | 'url' | 'date' | 'datetime-local' | 'time';

/**
 * iOS capitalises the first letter and corrects "words" in any text field,
 * which breaks addresses ("Ada@example.com").
 */
const TYPE_PROPS = {
  email: { autoCapitalize: 'none', autoCorrect: false, autoComplete: 'email' },
  url: { autoCapitalize: 'none', autoCorrect: false },
} as const;

/**
 * Tamagui's Input takes web `type`s and maps them to the right native
 * keyboard / secureTextEntry on iOS and Android. An empty string clears the
 * value (`undefined`), so `required` is enforced on cleared fields.
 */
function createTextWidget(type: InputType): Widget<string | undefined> {
  const typeProps = type === 'email' || type === 'url' ? TYPE_PROPS[type] : undefined;
  function TextInputWidget(props: WidgetProps<string | undefined>) {
    const { value, onChange } = props;
    const onChangeText = useCallback(
      (text: string) => onChange(text === '' ? undefined : text),
      [onChange],
    );
    return (
      <WidgetInput
        widget={props}
        type={type}
        value={value ?? ''}
        onChangeText={onChangeText}
        {...typeProps}
      />
    );
  }
  TextInputWidget.displayName = `TextWidget(${type})`;
  return TextInputWidget;
}

export const TextWidget = createTextWidget('text');
export const PasswordWidget = createTextWidget('password');
export const EmailWidget = createTextWidget('email');
export const UrlWidget = createTextWidget('url');
/** `format: date` (YYYY-MM-DD) matches the browser's date input value directly. */
export const DateWidget = createTextWidget('date');

export function TextareaWidget(props: WidgetProps<string | undefined>) {
  const { value, onChange, options } = props;
  const onChangeText = useCallback(
    (text: string) => onChange(text === '' ? undefined : text),
    [onChange],
  );
  const rows = typeof options.rows === 'number' ? options.rows : 4;
  return (
    <TextArea rows={rows} value={value ?? ''} onChangeText={onChangeText} {...inputProps(props)} />
  );
}

/**
 * `format: date-time` needs an RFC 3339 instant, while the browser's
 * datetime-local input yields `YYYY-MM-DDTHH:mm` in local time. The widget
 * converts in both directions; anything unparsable is passed through as typed
 * so validation can report it.
 */
export function DateTimeWidget(props: WidgetProps<string | undefined>) {
  const { value, onChange } = props;
  const onChangeText = useCallback(
    (text: string) => onChange(text === '' ? undefined : localToIso(text)),
    [onChange],
  );
  return (
    <WidgetInput
      widget={props}
      type="datetime-local"
      value={isoToLocal(value)}
      onChangeText={onChangeText}
    />
  );
}

/**
 * `format: time` is an RFC 3339 full-time (`HH:mm:ss` plus a UTC offset); the
 * browser's time input yields `HH:mm`. The widget completes it with seconds
 * and the device's current offset.
 */
export function TimeWidget(props: WidgetProps<string | undefined>) {
  const { value, onChange } = props;
  const onChangeText = useCallback(
    (text: string) => onChange(text === '' ? undefined : localToFullTime(text)),
    [onChange],
  );
  return (
    <WidgetInput
      widget={props}
      type="time"
      value={value?.slice(0, 5) ?? ''}
      onChangeText={onChangeText}
    />
  );
}

export function localToFullTime(local: string, date = new Date()): string {
  if (!/^\d\d:\d\d(:\d\d)?$/.test(local)) return local;
  const withSeconds = local.length === 5 ? `${local}:00` : local;
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${withSeconds}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;

export function localToIso(local: string): string {
  if (!LOCAL_DATETIME.test(local)) return local;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? local : date.toISOString();
}

export function isoToLocal(iso: string | undefined): string {
  if (iso === undefined) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

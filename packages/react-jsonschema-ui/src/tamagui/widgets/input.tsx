import type { ReactNode } from 'react';
import { Input, type InputProps, SizableText, XStack } from 'tamagui';
import type { WidgetProps } from '../../registry/types';

/**
 * Border of an input with errors. A literal rather than a theme key: the
 * Tamagui config packs share no red key, and this reads on light and dark.
 */
export const INVALID_BORDER_COLOR = '#e5484d' as const;

export function isInvalid(errors: readonly string[] | undefined): boolean {
  return errors !== undefined && errors.length > 0;
}

/** Props shared by every text-like input. */
export function inputProps<V>({
  id,
  placeholder,
  disabled,
  readOnly,
  autofocus,
  errors,
  onBlur,
}: WidgetProps<V>) {
  return {
    id,
    disabled,
    readOnly,
    autoFocus: autofocus,
    onBlur,
    ...(placeholder !== undefined && {
      placeholder,
      placeholderTextColor: 'placeholder-color' as const,
    }),
    ...(isInvalid(errors) && {
      'aria-invalid': true,
      'aria-describedby': `${id}__errors`,
      borderColor: INVALID_BORDER_COLOR,
    }),
  };
}

/**
 * Single-line input of a widget, with the fixed `prefix` / `suffix` of its
 * `ui:options` ("₹", "sqft") joined to its sides. They are display only and
 * never part of the value.
 */
export function WidgetInput<V>({
  widget,
  ...inputOwnProps
}: { readonly widget: WidgetProps<V> } & InputProps) {
  const { id, disabled, errors, options } = widget;
  const prefix = toAddon(options.prefix);
  const suffix = toAddon(options.suffix);
  const shared = inputProps(widget);
  if (prefix === undefined && suffix === undefined) {
    return <Input {...inputOwnProps} {...shared} />;
  }

  const invalid = isInvalid(errors);
  const describedBy = [
    prefix !== undefined && `${id}__prefix`,
    suffix !== undefined && `${id}__suffix`,
    invalid && `${id}__errors`,
  ].filter(Boolean);
  return (
    <XStack alignItems="stretch">
      {prefix !== undefined && (
        <Addon id={`${id}__prefix`} side="left" invalid={invalid} disabled={disabled}>
          {prefix}
        </Addon>
      )}
      <Input
        {...inputOwnProps}
        {...shared}
        aria-describedby={describedBy.join(' ')}
        flex={1}
        minWidth={0}
        // Keeps the focus outline above the suffix.
        zIndex={1}
        {...(prefix !== undefined && { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 })}
        {...(suffix !== undefined && { borderTopRightRadius: 0, borderBottomRightRadius: 0 })}
      />
      {suffix !== undefined && (
        <Addon id={`${id}__suffix`} side="right" invalid={invalid} disabled={disabled}>
          {suffix}
        </Addon>
      )}
    </XStack>
  );
}

/** Tamagui's own Input uses `md`; the v5 pack's types only know numbered radii. */
const INPUT_RADIUS = 'md' as '4';

/** The side facing the input has no border: the input draws the divider. */
function Addon({
  id,
  side,
  invalid,
  disabled,
  children,
}: {
  id: string;
  side: 'left' | 'right';
  invalid: boolean;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <XStack
      id={id}
      alignItems="center"
      paddingHorizontal="3"
      backgroundColor="background-press"
      borderWidth={1}
      borderColor={invalid ? INVALID_BORDER_COLOR : 'border-color'}
      {...(side === 'left'
        ? {
            borderRightWidth: 0,
            borderTopLeftRadius: INPUT_RADIUS,
            borderBottomLeftRadius: INPUT_RADIUS,
          }
        : {
            borderLeftWidth: 0,
            borderTopRightRadius: INPUT_RADIUS,
            borderBottomRightRadius: INPUT_RADIUS,
          })}
      {...(disabled && { opacity: 0.5 })}
    >
      {typeof children === 'string' || typeof children === 'number' ? (
        <SizableText size="3">{children}</SizableText>
      ) : (
        children
      )}
    </XStack>
  );
}

/** `ui:options` are untyped; an empty prefix means none. */
function toAddon(option: unknown): ReactNode | undefined {
  return option === undefined || option === null || option === '' || typeof option === 'boolean'
    ? undefined
    : (option as ReactNode);
}

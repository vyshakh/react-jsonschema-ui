import { useCallback, useMemo, useState } from 'react';
import {
  Adapt,
  Button,
  Checkbox,
  isWeb,
  Label,
  RadioGroup,
  Select,
  Sheet,
  SizableText,
  useConfiguration,
  XStack,
  YStack,
} from 'tamagui';
import type { EnumOption } from '../../parser/parse';
import type { WidgetProps } from '../../registry/types';
import { checkedDot, checkedFrame, checkedText } from './checked';
import { INVALID_BORDER_COLOR, isInvalid } from './input';

// Tamagui choice components key items by string; enum values can be any JSON
// value, so options are addressed by their index. React keys use it too:
// labels can repeat (two "Test Tower" entries with different ids).

const NONE = '';

function optionId(id: string, index: number): string {
  return `${id}__${index}`;
}

function indexOf(options: readonly EnumOption[], value: unknown): string {
  const index = options.findIndex((option) => Object.is(option.value, value));
  return index === -1 ? NONE : String(index);
}

function valueAt(options: readonly EnumOption[], key: string): unknown {
  return key === NONE ? undefined : options[Number(key)]?.value;
}

function invalidProps(id: string, errors: readonly string[] | undefined) {
  return isInvalid(errors)
    ? {
        'aria-invalid': true,
        'aria-describedby': `${id}__errors`,
        borderColor: INVALID_BORDER_COLOR,
      }
    : undefined;
}

/**
 * Popover list on web. Tamagui's Select renders no dropdown of its own on
 * native, so on touch devices it adapts to a bottom sheet. The sheet needs an
 * animation driver in the app's Tamagui config; without one, native gets an
 * inline list instead and touch browsers keep the popover.
 */
export function SelectWidget(props: WidgetProps) {
  const { animationDriver } = useConfiguration();
  if (!isWeb && !animationDriver) return <InlineSelect {...props} />;
  return <SheetSelect {...props} sheet={animationDriver != null} />;
}

function SheetSelect({
  id,
  value,
  onChange,
  onBlur,
  enumOptions,
  placeholder,
  disabled,
  readOnly,
  label,
  errors,
  sheet,
}: WidgetProps & { sheet: boolean }) {
  const options = enumOptions ?? [];
  const onValueChange = useCallback(
    (key: string) => {
      onChange(valueAt(options, key));
      onBlur();
    },
    [options, onChange, onBlur],
  );

  return (
    <Select
      id={id}
      value={indexOf(options, value)}
      onValueChange={onValueChange}
      disablePreventBodyScroll
    >
      <Select.Trigger
        disabled={disabled || readOnly}
        aria-label={label}
        {...invalidProps(id, errors)}
      >
        <Select.Value placeholder={placeholder ?? 'Select…'} />
      </Select.Trigger>

      {sheet && (
        <Adapt platform="touch">
          <Sheet modal dismissOnSnapToBottom snapPointsMode="fit">
            <Sheet.Container>
              <Sheet.Background />
              <Sheet.ScrollView>
                <Adapt.Contents />
              </Sheet.ScrollView>
            </Sheet.Container>
            <Sheet.Overlay />
          </Sheet>
        </Adapt>
      )}

      <Select.Content>
        <Select.Viewport minWidth={200}>
          <Select.Group>
            {options.map((option, index) => (
              <Select.Item key={optionId(id, index)} value={String(index)}>
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator marginLeft="auto">
                  <SizableText>✓</SizableText>
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Group>
        </Select.Viewport>
      </Select.Content>
    </Select>
  );
}

/** A trigger that expands the options in place: needs no portal, sheet or animations. */
function InlineSelect({
  id,
  value,
  onChange,
  onBlur,
  enumOptions,
  placeholder,
  disabled,
  readOnly,
  label,
  errors,
}: WidgetProps) {
  const options = enumOptions ?? [];
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => Object.is(option.value, value));
  const choose = (option: EnumOption) => {
    setOpen(false);
    onChange(option.value);
    onBlur();
  };
  return (
    <YStack gap="1">
      <Button
        id={id}
        variant="outlined"
        justifyContent="flex-start"
        disabled={disabled || readOnly}
        onPress={() => setOpen((was) => !was)}
        aria-label={label}
        aria-expanded={open}
        {...invalidProps(id, errors)}
      >
        {selected?.label ?? placeholder ?? 'Select…'}
      </Button>
      {open && (
        <YStack role="radiogroup" borderWidth={1} borderColor="border-color" borderRadius="4">
          {options.map((option, index) => (
            <Button
              key={optionId(id, index)}
              role="radio"
              aria-checked={option === selected}
              variant="quiet"
              justifyContent="space-between"
              onPress={() => choose(option)}
            >
              {option === selected ? `${option.label}  ✓` : option.label}
            </Button>
          ))}
        </YStack>
      )}
    </YStack>
  );
}

export function RadioWidget({
  id,
  value,
  onChange,
  onBlur,
  enumOptions,
  disabled,
  readOnly,
  options: uiOptions,
}: WidgetProps) {
  const options = enumOptions ?? [];
  const onValueChange = useCallback(
    (key: string) => {
      onChange(valueAt(options, key));
      onBlur();
    },
    [options, onChange, onBlur],
  );
  const Stack = uiOptions.inline === true ? XStack : YStack;
  return (
    <RadioGroup
      id={id}
      value={indexOf(options, value)}
      onValueChange={onValueChange}
      disabled={disabled || readOnly}
    >
      <Stack gap="2" flexWrap="wrap">
        {options.map((option, index) => {
          const itemId = optionId(id, index);
          return (
            <XStack key={itemId} gap="2" alignItems="center">
              {/* A <button> on web: its default padding would squash the dot. */}
              <RadioGroup.Item
                id={itemId}
                value={String(index)}
                size="sm"
                padding={0}
                {...checkedFrame(Object.is(option.value, value))}
              >
                <RadioGroup.Indicator {...checkedDot} />
              </RadioGroup.Item>
              <Label htmlFor={itemId} size="3">
                {option.label}
              </Label>
            </XStack>
          );
        })}
      </Stack>
    </RadioGroup>
  );
}

/** Multi-select for `type: array` with enum items (`ui:widget: 'checkboxes'`). */
export function CheckboxesWidget({
  id,
  value,
  onChange,
  onBlur,
  enumOptions,
  disabled,
  readOnly,
  options: uiOptions,
}: WidgetProps<unknown[] | undefined>) {
  const options = enumOptions ?? [];
  const selected = useMemo(() => new Set(value ?? []), [value]);
  const toggle = (option: EnumOption, checked: boolean) => {
    // Rebuild in option order so the stored array is deterministic.
    const next = options
      .filter((o) => (o === option ? checked : selected.has(o.value)))
      .map((o) => o.value);
    onChange(next.length > 0 ? next : undefined);
    onBlur();
  };
  const Stack = uiOptions.inline === true ? XStack : YStack;
  return (
    <Stack id={id} gap="2" flexWrap="wrap">
      {options.map((option, index) => {
        const itemId = optionId(id, index);
        return (
          <XStack key={itemId} gap="2" alignItems="center">
            <Checkbox
              id={itemId}
              size="md"
              checked={selected.has(option.value)}
              onCheckedChange={(checked) => toggle(option, checked === true)}
              {...checkedFrame(selected.has(option.value))}
              disabled={disabled || readOnly}
            >
              <Checkbox.Indicator>
                <SizableText size="3" {...checkedText}>
                  ✓
                </SizableText>
              </Checkbox.Indicator>
            </Checkbox>
            <Label htmlFor={itemId} size="3">
              {option.label}
            </Label>
          </XStack>
        );
      })}
    </Stack>
  );
}

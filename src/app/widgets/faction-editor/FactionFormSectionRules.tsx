import { Divider, Group, NumberInput, Radio, Stack, Switch, TextInput } from '@mantine/core';
import { factionSpecialRuleLabel, factionSpecialRuleLabels } from '@shared/factions/specialRule';
import { startingTreacheryCards, treacheryHandLimit } from '@shared/factions/treacheryCards';
import { useStore } from '@tanstack/react-form';
import { Section } from '@ui/block/Section';
import { ControlBlock } from '@ui/control/ControlBlock';
import { FormattedTextInput } from '@ui/control/FormattedTextInput';

import type { FactionFormApi } from './factionFormTypes';
import { InheritableControlBlock, useInheritableField } from './FactionInheritance';

function isBlank(value: string | undefined) {
  return value == null || value.trim().length === 0;
}

/** An empty rule is allowed, so the field says so rather than blocking the save. */
function advisory(blank: boolean, text: string) {
  return blank ? `${text} This is advisory and does not prevent saving.` : undefined;
}

function SetupFields({ form }: { form: FactionFormApi }) {
  return (
    <Stack component="section" gap="md" aria-label="Setup and revival">
      <Stack gap="md">
        <Stack gap="md">
          <form.Field name="rules.startText">
            {(field) => {
              return (
                <InheritableControlBlock
                  field="rules.startText"
                  title="Starting instructions"
                  inputId="rules-start"
                  warning={advisory(isBlank(field.state.value), 'Starting instructions are empty.')}
                  description={
                    'Setup instructions shown in the faction rules.\nLeave out the spice amount; it is printed already.'
                  }
                  input={(control) => (
                    <FormattedTextInput
                      {...control}
                      minRows={4}
                      profile="marks-only"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={field.handleChange}
                    />
                  )}
                />
              );
            }}
          </form.Field>

          <form.Field name="rules.revivalText">
            {(field) => {
              return (
                <InheritableControlBlock
                  field="rules.revivalText"
                  title="Revival instructions"
                  inputId="rules-revival"
                  warning={advisory(isBlank(field.state.value), 'Revival instructions are empty.')}
                  input={(control) => (
                    <FormattedTextInput
                      {...control}
                      minRows={3}
                      profile="marks-only"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={field.handleChange}
                    />
                  )}
                />
              );
            }}
          </form.Field>
        </Stack>

        <Stack gap="md">
          <form.Field name="rules.spiceCount">
            {(field) => (
              <InheritableControlBlock
                field="rules.spiceCount"
                title="Starting spice"
                description="Rendered in At start as “Starting spice: N”; use a positive whole number."
                inputId="rules-spice"
                input={(fieldProps) => (
                  <NumberInput
                    {...fieldProps}
                    min={1}
                    step={1}
                    allowDecimal={false}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(value) =>
                      field.handleChange(typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 1)
                    }
                  />
                )}
              />
            )}
          </form.Field>

          <form.Field name="rules.treacheryCount">
            {(field) => (
              <InheritableControlBlock
                field="rules.treacheryCount"
                title="Starting Treachery cards"
                description="Cards dealt at the start of the game. The standard is 1; Harkonnen start with 2."
                inputId="rules-treachery-count"
                input={(fieldProps) => (
                  <NumberInput
                    {...fieldProps}
                    min={0}
                    step={1}
                    allowDecimal={false}
                    value={startingTreacheryCards({ treacheryCount: field.state.value })}
                    onBlur={field.handleBlur}
                    onChange={(value) =>
                      field.handleChange(typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 1)
                    }
                  />
                )}
              />
            )}
          </form.Field>

          <form.Field name="rules.handLimit">
            {(field) => (
              <InheritableControlBlock
                field="rules.handLimit"
                title="Hand limit"
                description="The most Treachery cards this faction may hold. The standard is 4; Harkonnen hold up to 8."
                inputId="rules-hand-limit"
                input={(fieldProps) => (
                  <NumberInput
                    {...fieldProps}
                    min={1}
                    step={1}
                    allowDecimal={false}
                    value={treacheryHandLimit({ handLimit: field.state.value })}
                    onBlur={field.handleBlur}
                    onChange={(value) =>
                      field.handleChange(typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : 4)
                    }
                  />
                )}
              />
            )}
          </form.Field>

          <form.Field name="rules.treacheryTracker">
            {(field) => (
              <InheritableControlBlock
                field="rules.treacheryTracker"
                title="Treachery tracker"
                description={
                  'In Play, this faction can open a private tracker of every Treachery card:\nwho won it, and what is left in the deck.\nFor a faction that sees cards before they are bid on, as Atreides does.'
                }
                inputId="rules-treachery-tracker"
                input={(fieldProps) => (
                  <Switch
                    {...fieldProps}
                    checked={field.state.value ?? false}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.currentTarget.checked || undefined)}
                  />
                )}
              />
            )}
          </form.Field>
        </Stack>
      </Stack>
    </Stack>
  );
}

function FateFields({ form }: { form: FactionFormApi }) {
  const label = factionSpecialRuleLabel(useStore(form.store, (state) => state.values.rules.fate.label));
  const inheritance = useInheritableField('rules.fate', label);
  if (inheritance.parentValue) {
    return inheritance.parentValue;
  }
  return (
    <form.Field name="rules.fate.label">
      {(labelField) => {
        return (
          <Section title={label} action={inheritance.choice}>
            <ControlBlock
              title="Section name"
              description="Used on this faction's page, in Play, and on its sheet and PDF."
              input={
                <Radio.Group
                  aria-label="Section name"
                  value={labelField.state.value ?? 'karama'}
                  onBlur={labelField.handleBlur}
                  onChange={(value) => labelField.handleChange(value === 'fate' ? 'fate' : undefined)}
                >
                  <Group gap="md">
                    <Radio value="karama" label={factionSpecialRuleLabels.karama} color="selected" />
                    <Radio value="fate" label={factionSpecialRuleLabels.fate} color="selected" />
                  </Group>
                </Radio.Group>
              }
            />
            <form.Field name="rules.fate.title">
              {(field) => (
                <ControlBlock
                  title="Rule title (optional)"
                  description="Leave blank when this rule does not need a separate title."
                  inputId="rules-fate-title"
                  input={(fieldProps) => (
                    <TextInput
                      {...fieldProps}
                      value={field.state.value ?? ''}
                      onBlur={field.handleBlur}
                      onChange={(event) => field.handleChange(event.currentTarget.value || undefined)}
                    />
                  )}
                />
              )}
            </form.Field>
            <form.Field name="rules.fate.text">
              {(field) => {
                return (
                  <ControlBlock
                    title="Rule text"
                    inputId="rules-fate-text"
                    warning={advisory(isBlank(field.state.value), `${label} text is empty.`)}
                    input={(control) => (
                      <FormattedTextInput
                        {...control}
                        minRows={3}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={field.handleChange}
                      />
                    )}
                  />
                );
              }}
            </form.Field>
          </Section>
        );
      }}
    </form.Field>
  );
}

export function FactionFormSectionRules({
  form,
  part = 'all',
}: {
  form: FactionFormApi;
  part?: 'all' | 'setup' | 'fate';
}) {
  return (
    <>
      {part === 'all' || part === 'setup' ? <SetupFields form={form} /> : null}

      {part === 'all' ? <Divider my="lg" /> : null}

      {part === 'all' || part === 'fate' ? <FateFields form={form} /> : null}
    </>
  );
}

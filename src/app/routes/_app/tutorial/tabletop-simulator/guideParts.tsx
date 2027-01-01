import { Group, Stack, Text } from '@mantine/core';
import { KeyedText } from '@ui/content/Kbd';
import { PublishedImage } from '@ui/content/PublishedImage';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Bullets } from '@ui/list/Bullets';
import { ArrowUpRight } from 'lucide-react';

import type { GuideAction, GuidePicture, GuideStep } from './guide';

function StepActions({ actions }: Readonly<{ actions: readonly GuideAction[] }>) {
  return (
    <Group gap="sm">
      {actions.map((action) =>
        action.href === undefined ? (
          <LabeledAction key={action.label} icon={<ArrowUpRight size={17} />} disabledReason={action.missing}>
            {action.label}
          </LabeledAction>
        ) : (
          <LabeledAction
            key={action.label}
            icon={<ArrowUpRight size={17} />}
            href={action.href}
            target="_blank"
            rel="noopener"
          >
            {action.label}
          </LabeledAction>
        )
      )}
    </Group>
  );
}

/** Numbered steps, each with the links it needs. */
export function StepList({ steps }: Readonly<{ steps: readonly GuideStep[] }>) {
  return (
    <Bullets gap="xl">
      {steps.map((step, index) => (
        <Bullets.Item
          key={step.title}
          icon={
            <Text component="span" fw={700}>
              {index + 1}
            </Text>
          }
          title={step.title}
          detail={
            <Stack component="span" gap="sm">
              <Text component="span" inherit style={{ whiteSpace: 'pre-line' }}>
                <KeyedText>{step.body}</KeyedText>
              </Text>
              {step.actions ? <StepActions actions={step.actions} /> : null}
            </Stack>
          }
        />
      ))}
    </Bullets>
  );
}

export function GuideImage({ picture }: Readonly<{ picture: GuidePicture }>) {
  return (
    <PublishedImage
      src={picture.src}
      name={picture.alt}
      aspect={picture.aspect}
      radius="var(--mantine-radius-md)"
      raised
    />
  );
}

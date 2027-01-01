import { Box, Group, Radio, Select, Stack, Text, TextInput, VisuallyHidden } from '@mantine/core';
import { rulebookNameKey, rulebookNameSchema } from '@shared/rulebooks/metadata';
import type { RulebookRenderPageV1 } from '@shared/rulebooks/renderDocument';
import {
  DEFAULT_RULEBOOK_SETTINGS,
  getRulebookSize,
  rulebookDesignCatalogue,
  rulebookSizeCatalogue,
} from '@shared/rulebooks/settings';
import type { RulebookDesign, RulebookSettings, RulebookSize } from '@shared/rulebooks/settings';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { ActionError } from '@ui/block/ActionError';
import { BackToolbar } from '@ui/block/BackToolbar';
import { PageState } from '@ui/block/PageState';
import { PageTitle } from '@ui/block/PageTitle';
import { RulebookPreview } from '@ui/content/RulebookPreview';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PreviewChoice } from '@ui/control/PreviewChoice';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { Plus, X } from 'lucide-react';
import { useId, useReducer } from 'react';

import { loadRulebookCreationPage, useCreateRulebook, useRulebookCreationPage } from '@db/rulebooks';
import type { RulebookCreateSource, RulebookCreationPageData } from '@db/rulebooks';
import { pageHead } from '@app/routes/pageTitle';
import { RouteLoadError, RouteNotFound } from '@app/routes/routeStates';
import { LoginGate } from '@app/widgets/page-message/LoginGate';
import { PageMessage } from '@app/widgets/page-message/PageMessage';
import { RoutePending } from '@app/widgets/page-message/RoutePending';
import { RulebookPageRenderer } from '@game/rulebook/RulebookRenderer';

import styles from './create.module.css';

export const Route = createFileRoute('/_app/rulesets/$rulesetSlug/rulebooks/create')({
  loader: async ({ params }) => ({ page: await loadRulebookCreationPage(params.rulesetSlug) }),
  pendingComponent: () => (
    <RoutePending title="Create Rulebook" loading="Loading Ruleset">
      Checking access and saved Rulebooks.
    </RoutePending>
  ),
  errorComponent: CreateRulebookError,
  head: () => pageHead('Create rulebook'),
  component: CreateRulebookPage,
});

function CreateRulebookError({ error }: ErrorComponentProps) {
  return (
    <RouteLoadError
      title="Create Rulebook"
      back={<PageMessage.Back to="/rulesets">Back to rulesets</PageMessage.Back>}
      what="Ruleset could not be loaded"
      error={error}
    />
  );
}

type CreationDraft = {
  name: string;
  source: 'starter' | 'clone';
  cloneId: string | null;
  starterSettings: RulebookSettings;
  cloneDesign: RulebookDesign | undefined;
};
type CreationEvent =
  | { kind: 'name'; value: string }
  | { kind: 'source'; value: 'starter' | 'clone' }
  | { kind: 'clone'; value: string | null }
  | { kind: 'size'; value: RulebookSize }
  | { kind: 'design'; value: RulebookDesign };
function creationReducer(state: CreationDraft, event: CreationEvent): CreationDraft {
  switch (event.kind) {
    case 'name':
      return { ...state, name: event.value };
    case 'source':
      return { ...state, source: event.value };
    case 'clone':
      return { ...state, cloneId: event.value, cloneDesign: undefined };
    case 'size':
      return { ...state, starterSettings: { ...state.starterSettings, size: event.value } };
    case 'design':
      return state.source === 'clone'
        ? { ...state, cloneDesign: event.value }
        : { ...state, starterSettings: { ...state.starterSettings, design: event.value } };
  }
  throw new Error('Unreachable');
}

function creationSubmission(draft: CreationDraft, page: RulebookCreationPageData) {
  const name = rulebookNameSchema.safeParse(draft.name);
  if (!name.success) {
    return { input: null, nameError: draft.name ? name.error.issues[0].message : undefined };
  }
  if (page.rulebooks.some((book) => rulebookNameKey(book.name) === rulebookNameKey(name.data))) {
    return { input: null, nameError: 'A Rulebook with this name already exists in this Ruleset.' };
  }
  const clone = page.rulebooks.find((book) => book._id === draft.cloneId);
  const source: RulebookCreateSource | null =
    draft.source === 'starter'
      ? { kind: 'starter', settings: draft.starterSettings }
      : clone
        ? { kind: 'clone', rulebookId: clone._id, design: draft.cloneDesign ?? clone.draft_settings.design }
        : null;
  return { input: source ? { rulesetId: page.ruleset._id, name: name.data, source } : null, nameError: undefined };
}

function examplePage(id: string, pageNumber: number): RulebookRenderPageV1 {
  return {
    id,
    anchor: id,
    title: pageNumber === 2 ? 'Sequence of play' : 'Faction advantages',
    layoutId: 'single-column',
    showHeading: true,
    controlValues: {},
    regions: [
      {
        key: 'content',
        blocks: [
          {
            id: `${id}-rule`,
            kind: 'text',
            name: pageNumber === 2 ? 'A game turn' : 'Your faction',
            text:
              pageNumber === 2
                ? 'Each game turn follows a sequence of phases. Resolve the current phase before moving to the next.'
                : 'Each faction brings its own advantages to the game. Keep its player sheet nearby as a reference.',
          },
          {
            id: `${id}-example`,
            kind: 'text',
            name: pageNumber === 2 ? 'During a phase' : 'Alliances',
            text:
              pageNumber === 2
                ? 'Check the order of play, carry out the phase actions, and apply any relevant faction advantages.'
                : 'An alliance lets factions work together. Its benefits are described on the faction player sheets.',
          },
        ],
      },
    ],
  };
}

function SizeExample({ size, design, prefix }: RulebookSettings & { prefix: string }) {
  const dimensions = getRulebookSize(size);
  return (
    <div className={styles.sizeExample}>
      <div style={{ width: dimensions.widthMm, height: dimensions.heightMm }}>
        <RulebookPageRenderer page={examplePage(prefix, 2)} settings={{ size, design }} pageNumber={2} />
      </div>
    </div>
  );
}

function DesignExample({ settings, prefix }: { settings: RulebookSettings; prefix: string }) {
  return (
    <div className={styles.spread}>
      {[2, 3].map((pageNumber) => (
        <RulebookPageRenderer
          page={examplePage(`${prefix}-${pageNumber}`, pageNumber)}
          settings={settings}
          pageNumber={pageNumber}
          key={pageNumber}
        />
      ))}
    </div>
  );
}

/** Creation owns the selected values; these choices show their page proportions and facing-page treatment. */
function RulebookSettingsChoices({
  settings,
  onSizeChange,
  onDesignChange,
  disabled = false,
}: {
  settings: RulebookSettings;
  /** Omitted when a copy keeps its source Rulebook's Size. */
  onSizeChange?: (size: RulebookSize) => void;
  onDesignChange: (design: RulebookDesign) => void;
  disabled?: boolean;
}) {
  const prefix = `rulebook-choice-${useId().replace(/[^a-z0-9-]/gi, '')}`;
  const size = getRulebookSize(settings.size);
  return (
    <Box component="fieldset" disabled={disabled} className={styles.choices}>
      <Stack gap="lg">
        {onSizeChange ? (
          <ControlBlock
            title="Size"
            description="Size can be changed later when every Page layout supports it. Tall is A4 folded lengthwise."
            input={
              <PreviewChoice
                label="Rulebook Size"
                value={settings.size}
                onChange={onSizeChange}
                aspectRatio="275 / 307"
                options={rulebookSizeCatalogue.map((option) => ({
                  value: option.id,
                  label: option.label,
                  description: `${option.widthMm} × ${option.heightMm} mm`,
                  canvas: { width: 275, height: 307 },
                  preview: <SizeExample size={option.id} design={settings.design} prefix={`${prefix}-${option.id}`} />,
                }))}
              />
            }
          />
        ) : (
          <Text size="sm">
            This copy keeps the {size.label} size, {size.widthMm} × {size.heightMm} mm.
          </Text>
        )}
        <ControlBlock
          title="Design"
          description="Design can be changed later. These examples show two facing pages."
          input={
            <PreviewChoice
              label="Rulebook Design"
              value={settings.design}
              onChange={onDesignChange}
              aspectRatio="4 / 3"
              options={rulebookDesignCatalogue.map((option) => ({
                value: option.id,
                label: option.label,
                canvas: { width: size.widthMm * 2, height: size.heightMm },
                preview: (
                  <DesignExample
                    settings={{ size: settings.size, design: option.id }}
                    prefix={`${prefix}-${option.id}`}
                  />
                ),
              }))}
            />
          }
        />
        <Text size="sm" c="dimmed">
          {size.label}: {size.widthMm} × {size.heightMm} mm per page.
        </Text>
      </Stack>
    </Box>
  );
}

function CreateRulebookForm({ page }: { page: RulebookCreationPageData }) {
  const navigate = useNavigate();
  const create = useCreateRulebook();
  const [draft, send] = useReducer(creationReducer, {
    name: '',
    source: 'starter',
    cloneId: null,
    starterSettings: DEFAULT_RULEBOOK_SETTINGS,
    cloneDesign: undefined,
  });
  const { input, nameError } = creationSubmission(draft, page);
  const clone = page.rulebooks.find((book) => book._id === draft.cloneId);
  const settings =
    draft.source === 'starter'
      ? draft.starterSettings
      : clone
        ? { size: clone.draft_settings.size, design: draft.cloneDesign ?? clone.draft_settings.design }
        : undefined;
  const missing = {
    starter: 'Give the Rulebook a name and a size first.',
    clone: clone ? 'Give the Rulebook a name first.' : 'Choose a Rulebook to copy first.',
  }[draft.source];
  return (
    <Stack
      component="form"
      gap="md"
      onSubmit={(event) => {
        event.preventDefault();
        if (!input || create.isPending) {
          return;
        }
        create.mutate(input, {
          onSuccess: ({ rulebook }) =>
            void navigate({
              to: '/rulesets/$rulesetSlug/rulebooks/$rulebookSlug/edit',
              params: { rulesetSlug: page.ruleset.slug, rulebookSlug: rulebook.slug },
            }),
        });
      }}
    >
      <ControlBlock
        title="Rulebook name"
        input={(fieldProps) => (
          <TextInput
            {...fieldProps}
            name="name"
            required
            value={draft.name}
            disabled={create.isPending}
            error={nameError}
            onChange={(event) => send({ kind: 'name', value: event.currentTarget.value })}
          />
        )}
      />
      <ControlBlock
        title="Start from"
        input={
          <Radio.Group
            label={<VisuallyHidden>Start from</VisuallyHidden>}
            value={draft.source}
            onChange={(value) => {
              if (value === 'starter' || value === 'clone') {
                send({ kind: 'source', value });
              }
            }}
          >
            <Stack gap="sm">
              <Radio
                value="starter"
                label="Starter template"
                description="Begin with the application layouts and sample structured Blocks."
                disabled={create.isPending}
              />
              <Radio
                value="clone"
                label="Saved Rulebook"
                description="Copy a Rulebook from this Ruleset. Unsaved edits and Edition history are not copied."
                disabled={create.isPending || page.rulebooks.length === 0}
              />
            </Stack>
          </Radio.Group>
        }
      />
      {draft.source === 'clone' ? (
        <ControlBlock
          title="Rulebook to copy"
          input={(fieldProps) => (
            <Select
              {...fieldProps}
              placeholder="Choose a saved Rulebook"
              required
              searchable
              value={draft.cloneId}
              onChange={(value) => send({ kind: 'clone', value })}
              disabled={create.isPending}
              data={page.rulebooks.map((book) => ({ value: book._id, label: book.name }))}
              renderOption={({ option }) => {
                const rulebook = page.rulebooks.find((book) => book._id === option.value);
                return (
                  <Group gap="sm" wrap="nowrap">
                    <Box w={32} miw={32} aria-hidden>
                      <RulebookPreview
                        name={option.label}
                        size={rulebook?.settings.size}
                        imageUrl={rulebook?.first_page_image_url}
                        status={rulebook?.first_page_capture_status}
                        nameOnHover
                      />
                    </Box>
                    <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
                      {option.label}
                    </Text>
                  </Group>
                );
              }}
            />
          )}
        />
      ) : null}
      {settings ? (
        <RulebookSettingsChoices
          settings={settings}
          disabled={create.isPending}
          onSizeChange={draft.source === 'starter' ? (value) => send({ kind: 'size', value }) : undefined}
          onDesignChange={(value) => send({ kind: 'design', value })}
        />
      ) : null}
      <Text size="sm" c="dimmed">
        Creates a saved draft and matching Edition 1. The new Rulebook opens with no local changes.
      </Text>
      <ActionError subject="Rulebook" verb="create" error={create.error} />
      <Group gap="sm">
        <LabeledAction
          type="submit"
          intent="positive"
          emphasis="strong"
          icon={<Plus size={16} />}
          busy={create.isPending}
          disabledReason={input ? undefined : missing}
        >
          Create Rulebook
        </LabeledAction>
        <LabeledAction
          icon={<X size={16} />}
          disabledReason={create.isPending ? 'Wait for the Rulebook to be created.' : undefined}
          renderRoot={(props) => (
            <Link {...props} to="/rulesets/$rulesetSlug" params={{ rulesetSlug: page.ruleset.slug }} />
          )}
        >
          Cancel
        </LabeledAction>
      </Group>
    </Stack>
  );
}

function CreateRulebookPage() {
  const { rulesetSlug } = Route.useParams();
  const { page: seed } = Route.useLoaderData();
  const { data: page } = useRulebookCreationPage(rulesetSlug, seed);
  const back = (
    <PageMessage.Back to="/rulesets/$rulesetSlug" params={{ rulesetSlug }}>
      Back to ruleset
    </PageMessage.Back>
  );
  if (!page) {
    return <RouteNotFound title="Create Rulebook" back={back} noun="Ruleset" />;
  }
  if (!page.viewerAccess.capabilities.edit) {
    return (
      <PageMessage title="Create Rulebook" back={back}>
        {page.viewerAccess.viewer.kind === 'anonymous' ? (
          <LoginGate action="create a Rulebook" />
        ) : (
          <PageState kind="absent" title="Rulebook creation is unavailable">
            Only the Ruleset owner and active Group members may create Rulebooks.
          </PageState>
        )}
      </PageMessage>
    );
  }
  return (
    <PageLayout>
      <PageLayout.Header size="collapsed">
        <PageTitle title="Create Rulebook" />
      </PageLayout.Header>
      <PageLayout.Toolbar>
        <BackToolbar
          label={`Back to ${page.ruleset.name}`}
          renderRoot={(rootProps) => (
            <Link {...rootProps} to="/rulesets/$rulesetSlug" params={{ rulesetSlug: page.ruleset.slug }} />
          )}
        />
      </PageLayout.Toolbar>
      <PageLayout.Content>
        <Surface padding="lg">
          <CreateRulebookForm page={page} />
        </Surface>
      </PageLayout.Content>
    </PageLayout>
  );
}

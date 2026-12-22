import { Badge, FormSection, Skeleton, Stack, SwitchRow, TextField } from '@repo/design-system';
import {
  NotifyConditionsSection,
  NotifyTemplateSection,
  NotifyTriggerSection,
} from '@repo/record-notify/ui';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense, useState } from 'react';
import { currentAppFieldsAtom } from '@/config/states/kintone';
import {
  getCommonPropertyAtom,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
  selectedConditionIdAtom,
  tokenInputAtom,
  tokenRegisteredAtom,
} from '@/config/states/plugin';
import { previewAppStatusAtom } from '@/config/states/status';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { isValidChannelId, parseUserIds } from '@/lib/slack';
import DeleteButton from './condition-delete-button';

const lang = LANGUAGE === 'en' ? 'en' : 'ja';

const commonMemoAtom = getCommonPropertyAtom('memo');
const memoAtom = getConditionPropertyAtom('memo');
const channelIdAtom = getConditionPropertyAtom('channelId');
const mentionChannelAtom = getConditionPropertyAtom('mentionChannel');
const mentionUserIdsAtom = getConditionPropertyAtom('mentionUserIds');
const triggersAtom = getConditionPropertyAtom('triggers');
const statusToAtom = getConditionPropertyAtom('statusTo');
const conditionsAtom = getConditionPropertyAtom('conditions');
const conditionJoinAtom = getConditionPropertyAtom('conditionJoin');
const templateAtom = getConditionPropertyAtom('template');
const includeRecordLinkAtom = getConditionPropertyAtom('includeRecordLink');

const TokenSection: FC = () => {
  const [token, setToken] = useAtom(tokenInputAtom);
  const registered = useAtomValue(tokenRegisteredAtom);
  return (
    <FormSection
      title={t('config.common.section.token')}
      description={t('config.common.description.token')}
    >
      <Stack gap='sm'>
        <div>
          <Badge tone={registered ? 'success' : 'warning'}>
            {registered ? t('config.common.token.registered') : t('config.common.token.missing')}
          </Badge>
        </div>
        <TextField
          label={t('config.common.token.label')}
          type='password'
          autoComplete='off'
          value={token}
          width='lg'
          onChange={(event) => setToken(event.target.value)}
        />
      </Stack>
    </FormSection>
  );
};

const CommonForm: FC = () => {
  const [memo, setMemo] = useAtom(commonMemoAtom);
  return (
    <Stack gap='lg'>
      <TokenSection />
      <FormSection
        title={t('config.common.section.basic')}
        description={t('config.common.description.memo')}
      >
        <TextField
          label={t('config.common.memo.label')}
          value={memo}
          onChange={(event) => setMemo(event.target.value)}
          width='md'
        />
      </FormSection>
    </Stack>
  );
};

const MemoSection: FC = () => {
  const [memo, setMemo] = useAtom(memoAtom);
  return (
    <FormSection
      title={t('config.form.section.basic')}
      description={t('config.form.description.memo')}
    >
      <TextField
        label={t('config.condition.memo.label')}
        value={memo}
        onChange={(event) => setMemo(event.target.value)}
        width='md'
      />
    </FormSection>
  );
};

const ChannelSection: FC = () => {
  const [channelId, setChannelId] = useAtom(channelIdAtom);
  const [mentionChannel, setMentionChannel] = useAtom(mentionChannelAtom);
  const [mentionUserIds, setMentionUserIds] = useAtom(mentionUserIdsAtom);
  const [mentionInput, setMentionInput] = useState(mentionUserIds.join(', '));
  const channelError =
    channelId.trim() !== '' && !isValidChannelId(channelId)
      ? t('config.condition.channelId.error')
      : undefined;
  return (
    <FormSection
      title={t('config.form.section.channel')}
      description={t('config.form.description.channel')}
    >
      <Stack gap='sm'>
        <TextField
          label={t('config.condition.channelId.label')}
          value={channelId}
          error={channelError}
          width='sm'
          onChange={(event) => setChannelId(event.target.value)}
        />
        <SwitchRow
          checked={mentionChannel}
          label={t('config.condition.mentionChannel.label')}
          onCheckedChange={setMentionChannel}
        />
        <TextField
          label={t('config.condition.mentionUserIds.label')}
          helperText={t('config.condition.mentionUserIds.helper')}
          value={mentionInput}
          width='lg'
          onChange={(event) => {
            setMentionInput(event.target.value);
            setMentionUserIds(parseUserIds(event.target.value));
          }}
        />
      </Stack>
    </FormSection>
  );
};

const TriggerSectionContent: FC = () => {
  const status = useAtomValue(previewAppStatusAtom);
  const [triggers, setTriggers] = useAtom(triggersAtom);
  const [statusTo, setStatusTo] = useAtom(statusToAtom);
  return (
    <NotifyTriggerSection
      lang={lang}
      triggers={triggers}
      onTriggersChange={setTriggers}
      statusTo={statusTo}
      onStatusToChange={setStatusTo}
      statusNames={status.enabled ? status.stateNames : null}
    />
  );
};

const FieldSectionsContent: FC = () => {
  const fields = useAtomValue(currentAppFieldsAtom);
  const [conditions, setConditions] = useAtom(conditionsAtom);
  const [conditionJoin, setConditionJoin] = useAtom(conditionJoinAtom);
  const [template, setTemplate] = useAtom(templateAtom);
  const [includeRecordLink, setIncludeRecordLink] = useAtom(includeRecordLinkAtom);
  return (
    <>
      <NotifyConditionsSection
        lang={lang}
        fields={fields}
        conditions={conditions}
        onConditionsChange={setConditions}
        conditionJoin={conditionJoin}
        onConditionJoinChange={setConditionJoin}
      />
      <NotifyTemplateSection
        lang={lang}
        fields={fields}
        template={template}
        onTemplateChange={setTemplate}
        includeRecordLink={includeRecordLink}
        onIncludeRecordLinkChange={setIncludeRecordLink}
      />
    </>
  );
};

const ConditionForm: FC = () => {
  // 条件を切り替えたときに入力途中の宛先欄をその条件の値で作り直す
  const selectedId = useAtomValue(selectedConditionIdAtom);
  return (
    <Stack gap='lg'>
      <MemoSection />
      <ChannelSection key={selectedId ?? 'none'} />
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <TriggerSectionContent />
      </Suspense>
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <FieldSectionsContent />
      </Suspense>
      <DeleteButton />
    </Stack>
  );
};

export default function Form() {
  const commonShown = useAtomValue(isConditionIdUnselectedAtom);
  return commonShown ? <CommonForm /> : <ConditionForm />;
}

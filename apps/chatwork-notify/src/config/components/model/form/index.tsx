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
import { isValidRoomId, parseAccountIds } from '@/lib/chatwork';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';

const lang = LANGUAGE === 'en' ? 'en' : 'ja';

const commonMemoAtom = getCommonPropertyAtom('memo');
const memoAtom = getConditionPropertyAtom('memo');
const roomIdAtom = getConditionPropertyAtom('roomId');
const mentionAllAtom = getConditionPropertyAtom('mentionAll');
const mentionAccountIdsAtom = getConditionPropertyAtom('mentionAccountIds');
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

const RoomSection: FC = () => {
  const [roomId, setRoomId] = useAtom(roomIdAtom);
  const [mentionAll, setMentionAll] = useAtom(mentionAllAtom);
  const [mentionAccountIds, setMentionAccountIds] = useAtom(mentionAccountIdsAtom);
  const [mentionInput, setMentionInput] = useState(mentionAccountIds.join(', '));
  const roomError =
    roomId.trim() !== '' && !isValidRoomId(roomId) ? t('config.condition.roomId.error') : undefined;
  return (
    <FormSection
      title={t('config.form.section.room')}
      description={t('config.form.description.room')}
    >
      <Stack gap='sm'>
        <TextField
          label={t('config.condition.roomId.label')}
          value={roomId}
          inputMode='numeric'
          error={roomError}
          width='sm'
          onChange={(event) => setRoomId(event.target.value)}
        />
        <SwitchRow
          checked={mentionAll}
          label={t('config.condition.mentionAll.label')}
          onCheckedChange={setMentionAll}
        />
        <TextField
          label={t('config.condition.mentionAccountIds.label')}
          helperText={t('config.condition.mentionAccountIds.helper')}
          value={mentionInput}
          width='lg'
          onChange={(event) => {
            setMentionInput(event.target.value);
            setMentionAccountIds(parseAccountIds(event.target.value));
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
      <RoomSection key={selectedId ?? 'none'} />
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

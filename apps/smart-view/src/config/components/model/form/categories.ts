import type { ComponentType } from 'react';
import type { FormCategoryId } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import TabAdvanced from './tabs/tab-advanced';
import TabAppearance from './tabs/tab-appearance';
import TabBasic from './tabs/tab-basic';
import TabOperations from './tabs/tab-operations';
import TabSearch from './tabs/tab-search';

export interface FormCategory {
  id: FormCategoryId;
  label: string;
  Component: ComponentType;
}

export const formCategories: FormCategory[] = [
  { id: 'basic', label: t('config.app.form.tabs.basic'), Component: TabBasic },
  { id: 'appearance', label: t('config.app.form.tabs.appearance'), Component: TabAppearance },
  { id: 'operations', label: t('config.app.form.tabs.operations'), Component: TabOperations },
  { id: 'search', label: t('config.app.form.tabs.search'), Component: TabSearch },
  { id: 'advanced', label: t('config.app.form.tabs.advanced'), Component: TabAdvanced },
];

import { copyableDstAppPropertiesAtom } from '../../../../states/kintone';
import { copiesAtom } from '../../../../states/plugin';
import CommonForm from './common';

export default () => (
  <CommonForm appPropertiesAtom={copyableDstAppPropertiesAtom} copiesAtom={copiesAtom} />
);

import { copyDestinationDstAppInsubtablePropertiesAtom } from '../../../../states/kintone';
import { insubtableCopiesAtom } from '../../../../states/plugin';
import CommonForm from './common';

export default () => (
  <CommonForm
    appPropertiesAtom={copyDestinationDstAppInsubtablePropertiesAtom}
    copiesAtom={insubtableCopiesAtom}
  />
);

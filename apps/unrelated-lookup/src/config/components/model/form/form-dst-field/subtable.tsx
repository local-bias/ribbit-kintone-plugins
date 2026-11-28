import { targetDstAppInsubtablePropertiesState } from '../../../../states/kintone';
import { dstInsubtableFieldCodeAtom } from '../../../../states/plugin';
import CommonForm from './common';

export default () => (
  <CommonForm
    appPropertiesAtom={targetDstAppInsubtablePropertiesState}
    fieldCodeAtom={dstInsubtableFieldCodeAtom}
  />
);

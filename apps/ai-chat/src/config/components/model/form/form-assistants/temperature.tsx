import { SliderField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { temperatureAtom } from '@/config/states/plugin';

const MARKS = [
  { value: 0, label: 'より厳格' },
  { value: 2, label: 'より創造的' },
];

export default function Temperature() {
  const [temperature, setTemperature] = useAtom(temperatureAtom);

  return (
    <SliderField
      label='回答のランダム性'
      value={temperature}
      min={0}
      max={2}
      step={0.1}
      marks={MARKS}
      width='md'
      onValueChange={setTemperature}
    />
  );
}

import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import DraftListModal from './draft-list-modal';
import RestoreBanner from './restore-banner';
import StatusBar from './status-bar';

export default function EditSessionApp() {
  return (
    <Provider store={store}>
      <RestoreBanner />
      <StatusBar />
      <DraftListModal />
    </Provider>
  );
}

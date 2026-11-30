import { toast } from '@repo/ui/web-components';
import '@/lib/global';
import './event';

// 以前の通知（notistack の maxSnack={1}）と同じく、同時に表示する通知は1件にする
toast.configure({ maxVisible: 1 });

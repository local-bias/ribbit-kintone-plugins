import {
  Button,
  Dialog,
  IconButton,
  Inline,
  SegmentedControl,
  Stack,
  TextareaField,
  TextField,
} from '@repo/design-system';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useAtom, useAtomValue } from 'jotai';
import {
  Bold,
  Code,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pencil,
  Quote,
  Redo2,
  RemoveFormatting,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import {
  conditionContentModeAtom,
  conditionHtmlAtom,
  conditionLabelAtom,
  selectedConditionIdAtom,
} from '@/config/states/plugin';
import { normalizeTooltipHtml } from '@/lib/tooltip-html';
import type { TooltipContentMode } from '@/schema/plugin-config';

type UrlDialogMode = 'link' | 'image';

type UrlDialogState = {
  open: boolean;
  mode: UrlDialogMode;
};

type HtmlHintEditorProps = {
  value: string;
  onChange: (value: string) => void;
};

const LINK_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const IMAGE_URL_PROTOCOLS = new Set(['http:', 'https:']);
const MAX_DATA_IMAGE_URL_LENGTH = 700_000;
const DATA_IMAGE_PATTERN = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i;

const HTML_ESCAPE_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPE_ENTITIES[character] ?? character);
}

function getUrlValidationMessage(mode: UrlDialogMode): string {
  return mode === 'image'
    ? '画像URLは http(s)、または500KB程度までの png/jpeg/gif/webp の data:image を指定してください。'
    : 'リンクURLは http(s)、mailto、tel を指定してください。';
}

function getSafeUrl(value: string, mode: UrlDialogMode): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (mode === 'image' && DATA_IMAGE_PATTERN.test(trimmed)) {
    if (trimmed.length > MAX_DATA_IMAGE_URL_LENGTH) {
      return null;
    }
    return trimmed;
  }

  try {
    const parsedUrl = new URL(trimmed, window.location.origin);
    const allowedProtocols = mode === 'image' ? IMAGE_URL_PROTOCOLS : LINK_URL_PROTOCOLS;
    if (!allowedProtocols.has(parsedUrl.protocol)) {
      return null;
    }
    return parsedUrl.href;
  } catch {
    return null;
  }
}

function ToolbarButton(props: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <span
      className={
        props.active
          ? 'inline-flex rounded-control border border-primary-border bg-primary-wash text-primary'
          : 'inline-flex rounded-control border border-hairline bg-surface'
      }
    >
      <IconButton
        size='sm'
        aria-label={props.title}
        title={props.title}
        aria-pressed={props.active}
        disabled={props.disabled}
        onClick={props.onClick}
      >
        <span className={props.active ? 'inline-flex text-primary' : 'inline-flex'}>
          {props.children}
        </span>
      </IconButton>
    </span>
  );
}

function ToolbarDivider() {
  return <span className='mx-0.5 h-5 w-px bg-hairline' aria-hidden='true' />;
}

function HtmlHintEditor(props: HtmlHintEditorProps) {
  return (
    <TextareaField
      label='HTML'
      rows={12}
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
      placeholder='<p>ここにヒントを入力してください。</p>'
      helperText='入力されたHTMLは表示時にサニタイズされます。'
    />
  );
}

function RichTextHintEditor() {
  const [value, setValue] = useAtom(conditionLabelAtom);
  const [dialogState, setDialogState] = useState<UrlDialogState>({ open: false, mode: 'link' });
  const [url, setUrl] = useState('');
  const [urlError, setUrlError] = useState('');
  const [label, setLabel] = useState('');
  const [alt, setAlt] = useState('');

  const editor = useEditor({
    immediatelyRender: false,
    injectCSS: false,
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [2, 3],
        },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
      Image.configure({
        allowBase64: true,
      }),
      Placeholder.configure({
        placeholder:
          'ここにヒントを入力してください。見出し、箇条書き、リンク、画像もツールバーから追加できます。',
      }),
    ],
    content: normalizeTooltipHtml(value),
    onUpdate: ({ editor: currentEditor }) => {
      setValue(currentEditor.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) {
      return;
    }
    const normalized = normalizeTooltipHtml(value);
    if (editor.getHTML() === normalized) {
      return;
    }
    editor.commands.setContent(normalized, { emitUpdate: false });
  }, [editor, value]);

  const openDialog = (mode: UrlDialogMode) => {
    setDialogState({ open: true, mode });
    setUrl('');
    setUrlError('');
    setAlt('');
    setLabel(
      editor?.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to) ?? ''
    );
  };

  const closeDialog = () => {
    setDialogState((current) => ({ ...current, open: false }));
    setUrl('');
    setUrlError('');
    setAlt('');
    setLabel('');
  };

  const submitDialog = () => {
    if (!editor || !url.trim()) {
      return;
    }
    const safeUrl = getSafeUrl(url, dialogState.mode);
    if (!safeUrl) {
      setUrlError(getUrlValidationMessage(dialogState.mode));
      return;
    }
    const escapedUrl = escapeHtml(safeUrl);
    if (dialogState.mode === 'image') {
      const escapedAlt = escapeHtml(alt);
      editor.chain().focus().insertContent(`<img src="${escapedUrl}" alt="${escapedAlt}" />`).run();
      closeDialog();
      return;
    }

    if (editor.state.selection.empty) {
      const linkText = escapeHtml(label.trim() || safeUrl);
      editor
        .chain()
        .focus()
        .insertContent(
          `<a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${linkText}</a>`
        )
        .run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: safeUrl }).run();
    }
    closeDialog();
  };

  return (
    <Stack gap='xs'>
      <div className='overflow-hidden rounded-control border border-border bg-surface'>
        <div
          role='toolbar'
          aria-label='ヒント編集ツールバー'
          className='flex flex-wrap items-center gap-1.5 border-b border-hairline bg-bg-subtle p-2.5'
        >
          <ToolbarButton
            title='太字'
            active={editor?.isActive('bold')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton
            title='斜体'
            active={editor?.isActive('italic')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton
            title='下線'
            active={editor?.isActive('underline')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton
            title='書式をクリア'
            disabled={!editor}
            onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
          >
            <RemoveFormatting className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>

          <ToolbarDivider />

          <ToolbarButton
            title='見出し'
            active={Boolean(editor?.isActive('heading', { level: 2 }))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            <Heading2 className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton
            title='箇条書き'
            active={editor?.isActive('bulletList')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton
            title='番号付きリスト'
            active={editor?.isActive('orderedList')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton
            title='引用'
            active={editor?.isActive('blockquote')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            <Quote className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton
            title='区切り線'
            disabled={!editor}
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          >
            <Minus className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>

          <ToolbarDivider />

          <ToolbarButton title='リンクを追加' disabled={!editor} onClick={() => openDialog('link')}>
            <Link2 className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton
            title='リンクを削除'
            disabled={!editor?.isActive('link')}
            onClick={() => editor?.chain().focus().unsetLink().run()}
          >
            <Unlink className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton title='画像を追加' disabled={!editor} onClick={() => openDialog('image')}>
            <ImageIcon className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>

          <ToolbarDivider />

          <ToolbarButton
            title='元に戻す'
            disabled={!editor?.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <Undo2 className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
          <ToolbarButton
            title='やり直す'
            disabled={!editor?.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <Redo2 className='h-4 w-4' strokeWidth={1.75} />
          </ToolbarButton>
        </div>

        <div className='rb-hint-editor-area'>
          <EditorContent editor={editor} />
        </div>
      </div>

      <p className='m-0 text-xs leading-[1.6] text-fg-muted'>
        ツールバーから文字装飾や見出し、リンク、画像を追加できます。
      </p>

      <Dialog.Root open={dialogState.open} onClose={closeDialog} size='sm'>
        <Dialog.Header>
          <Dialog.Title>
            {dialogState.mode === 'image' ? '画像を挿入' : 'リンクを挿入'}
          </Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>
          <Stack gap='md'>
            <TextField
              autoFocus
              label={dialogState.mode === 'image' ? '画像URL' : 'リンクURL'}
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setUrlError('');
              }}
              placeholder='https://example.com/...'
              error={urlError || undefined}
              helperText={urlError ? undefined : getUrlValidationMessage(dialogState.mode)}
            />
            {dialogState.mode === 'image' ? (
              <TextField
                label='代替テキスト'
                value={alt}
                onChange={(event) => setAlt(event.target.value)}
              />
            ) : (
              <TextField
                label='表示テキスト'
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                helperText='文字を選択してからリンクを追加した場合は、その選択範囲がリンクになります。'
              />
            )}
          </Stack>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant='outline' onClick={closeDialog}>
            キャンセル
          </Button>
          <Button variant='primary' onClick={submitDialog} disabled={!url.trim()}>
            挿入
          </Button>
        </Dialog.Footer>
      </Dialog.Root>
    </Stack>
  );
}

const CONTENT_MODE_OPTIONS = [
  {
    value: 'richText',
    label: 'リッチエディタ',
    content: (
      <span className='inline-flex items-center gap-1.5'>
        <Pencil className='size-3.5' strokeWidth={1.75} aria-hidden='true' />
        <span>リッチエディタ</span>
      </span>
    ),
  },
  {
    value: 'html',
    label: 'HTML',
    content: (
      <span className='inline-flex items-center gap-1.5'>
        <Code className='size-3.5' strokeWidth={1.75} aria-hidden='true' />
        <span>HTML</span>
      </span>
    ),
  },
] as const;

export function HintEditor() {
  const [contentMode, setContentMode] = useAtom(conditionContentModeAtom);
  const [html, setHtml] = useAtom(conditionHtmlAtom);
  const [richText] = useAtom(conditionLabelAtom);
  const selectedConditionId = useAtomValue(selectedConditionIdAtom);

  const onContentModeChange = (nextMode: TooltipContentMode) => {
    if (nextMode === contentMode) {
      return;
    }
    if (nextMode === 'html' && !html.trim() && richText.trim()) {
      setHtml(richText);
    }
    setContentMode(nextMode);
  };

  return (
    <Stack gap='sm'>
      <Inline gap='sm' align='center'>
        <span className='text-xs font-medium text-fg-muted'>入力モード</span>
        <SegmentedControl<TooltipContentMode>
          aria-label='入力モード'
          value={contentMode}
          onValueChange={onContentModeChange}
          options={CONTENT_MODE_OPTIONS}
        />
      </Inline>
      {contentMode === 'html' ? (
        <HtmlHintEditor value={html} onChange={setHtml} />
      ) : (
        <RichTextHintEditor key={selectedConditionId ?? 'default'} />
      )}
    </Stack>
  );
}

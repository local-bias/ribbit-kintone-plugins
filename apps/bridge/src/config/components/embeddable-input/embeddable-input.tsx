import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { EditorContent, useEditor } from '@tiptap/react';
import { type FocusEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CandidateDropdown } from './candidate-dropdown';
import { EmbeddedItemNode, SingleLine } from './embedded-node';
import {
  APP_EMBEDDABLE_PROPERTIES,
  createLabelResolver,
  parseToEditorContent,
  serializeEditorToString,
} from './parser';
import type {
  AppCandidate,
  EmbeddableCandidate,
  EmbeddableInputProps,
  EmbeddableTab,
  EmbeddedItem,
  FieldCandidate,
} from './types';

function candidateToItem(candidate: EmbeddableCandidate): EmbeddedItem {
  if (candidate.type === 'fieldCode') {
    return { type: 'fieldCode', value: candidate.code, label: candidate.label };
  }
  return { type: 'app', value: candidate.key, label: candidate.label };
}

/**
 * A text input field that allows embedding kintone field codes and app properties inline.
 *
 * Embedded items are rendered as badge-like chips within the text,
 * and serialized as `{{fieldCode:XXX}}` or `{{app:XXX}}`.
 *
 * A dropdown with search and category tabs appears when the input is focused,
 * letting users pick items to embed at the cursor position.
 *
 * Built on tiptap (ProseMirror) for robust text editing and caret management.
 */
export function EmbeddableInput({
  value,
  onChange,
  fieldProperties,
  app,
  label,
  placeholder,
  disabled = false,
  size = 'medium',
}: EmbeddableInputProps) {
  const [focused, setFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Suppress onChange during programmatic content updates
  const suppressOnChangeRef = useRef(false);

  const resolveLabel = useMemo(
    () => createLabelResolver(fieldProperties, app),
    [fieldProperties, app]
  );

  const editor = useEditor({
    // 基本スタイルを document.head に入れない（Shadow Root の中では当たらないため、config.css に定義）
    injectCSS: false,
    extensions: [Document, Paragraph, Text, EmbeddedItemNode, SingleLine],
    content: parseToEditorContent(value, resolveLabel),
    editable: !disabled,
    onUpdate: ({ editor: ed }) => {
      if (suppressOnChangeRef.current) return;
      const serialized = serializeEditorToString(ed);
      onChangeRef.current(serialized);
    },
  });

  // Sync editable state
  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      editor.setEditable(!disabled);
    }
  }, [editor, disabled]);

  // Sync external value changes (e.g. parent resets the value)
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    // Only sync when editor is NOT focused (avoid cursor jumps during typing)
    if (editor.isFocused) return;

    const currentSerialized = serializeEditorToString(editor);
    if (currentSerialized !== value) {
      suppressOnChangeRef.current = true;
      editor.commands.setContent(parseToEditorContent(value, resolveLabel));
      suppressOnChangeRef.current = false;
    }
  }, [editor, value, resolveLabel]);

  // Build tabs
  const tabs = useMemo<EmbeddableTab[]>(() => {
    const result: EmbeddableTab[] = [];
    if (fieldProperties && fieldProperties.length > 0) {
      const candidates: FieldCandidate[] = fieldProperties.map((f) => ({
        type: 'fieldCode',
        code: f.code,
        label: f.label,
        fieldType: f.type,
      }));
      result.push({ key: 'fieldCode', label: 'フィールド', candidates });
    }
    if (app) {
      const candidates: AppCandidate[] = APP_EMBEDDABLE_PROPERTIES.map((p) => ({
        type: 'app',
        key: p.key,
        label: p.label,
      }));
      result.push({ key: 'app', label: 'アプリ', candidates });
    }
    return result;
  }, [fieldProperties, app]);

  // Insert embedded item at current cursor position
  const handleSelect = useCallback(
    (candidate: EmbeddableCandidate) => {
      if (!editor || editor.isDestroyed) return;
      const item = candidateToItem(candidate);

      // focus() restores the last cursor position even if the editor was blurred
      editor.chain().focus().insertContent({ type: 'embeddedItem', attrs: item }).run();
    },
    [editor]
  );

  const handleContainerFocus = useCallback(() => {
    if (!disabled) setFocused(true);
  }, [disabled]);

  const handleContainerBlur = useCallback((e: FocusEvent) => {
    // Don't close dropdown if focus moves to another element inside the container
    if (containerRef.current?.contains(e.relatedTarget as Node)) return;
    setFocused(false);
  }, []);

  const isEmpty = !value;

  return (
    <div
      ref={containerRef}
      className='rb-embeddable-input'
      data-focused={focused ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      data-size={size}
      onFocus={handleContainerFocus}
      onBlur={handleContainerBlur}
    >
      {label && <span className='rb-embeddable-input-label'>{label}</span>}

      <div className='rb-embeddable-input-area relative'>
        {isEmpty && placeholder && !focused && (
          <span
            aria-hidden='true'
            className='pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-md text-fg-subtle'
          >
            {placeholder}
          </span>
        )}
        <EditorContent editor={editor} />
      </div>

      {focused && tabs.length > 0 && <CandidateDropdown tabs={tabs} onSelect={handleSelect} />}
    </div>
  );
}

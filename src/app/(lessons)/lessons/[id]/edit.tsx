import { getStringAsync, StringFormat } from 'expo-clipboard';
import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { useConfirm } from '@/components/confirm-dialog';
import { LessonLanguageContext } from '@/components/lesson-tags';
import { MarkdownView } from '@/components/markdown-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Strings } from '@/constants/strings';
import {
  BottomTabInset,
  MaxContentWidth,
  MinTouchSize,
  ScrollBottomPadding,
  Spacing,
} from '@/constants/theme';
import { useDataChanged, useDatabase, useQuery } from '@/data/context';
import type { Database } from '@/data/database';
import { readsClipboardAfterPaste, usePasteEvent } from '@/hooks/use-paste-event';
import { useTheme } from '@/hooks/use-theme';
import {
  insertion,
  markdownForPaste,
  mayBePaste,
  pastedText,
  type Insertion,
} from '@/lesson/paste';
import { loadLessonText, saveLessonText } from '@/lesson/reader';

type Mode = 'markdown' | 'preview';
type Selection = { start: number; end: number };
/** The clipboard as HTML and as plain text; the same text twice when it has no HTML. */
const readClipboard = () =>
  Promise.all([getStringAsync({ preferredFormat: StringFormat.HTML }), getStringAsync()]);

/**
 * A lesson's Markdown, to edit and preview. A copied web page is pasted as basic Markdown (see
 * src/lesson/paste.ts), with "Paste from clipboard" or with the system's own Paste. Save keeps the text and goes back to the
 * lesson; leaving with unsaved changes asks first.
 */
export default function LessonEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback((db: Database) => loadLessonText(db, id), [id]);
  const { data, error } = useQuery(load);
  const db = useDatabase();
  const changed = useDataChanged();
  const confirm = useConfirm();
  const theme = useTheme();

  // What was typed, or null before any change. The draft is that, or else the saved text, so a
  // reload while editing (the app coming back to the foreground) keeps what was typed.
  const [edits, setDraft] = useState<string | null>(null);
  const draft = edits ?? data?.text ?? null;

  const [mode, setMode] = useState<Mode>('markdown');
  // Where a paste goes: the cursor, or the end of the text before the field has had one.
  const [selection, setSelection] = useState<Selection | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const dirty = edits !== null && edits !== data?.text;

  // Back with unsaved changes asks first: Android's back button, the header's, or a swipe.
  usePreventRemove(dirty, ({ repeat }) => {
    void confirm({
      title: Strings.lessonEditor.discardTitle,
      message: Strings.lessonEditor.discardMessage,
      confirm: Strings.lessonEditor.discard,
      destructive: true,
    }).then((discard) => {
      if (!discard) return;
      // Lift the guard, then leave as asked. Dispatching the held-back action with the guard still
      // on meets it again, and asks again.
      setDraft(null);
      repeat();
    });
  });

  // Back to the lesson once the saved text has reloaded as the draft, so the guard above lets it go.
  useEffect(() => {
    if (leaving && !dirty) router.back();
  }, [leaving, dirty]);

  const save = useCallback(async () => {
    if (draft === null) return;
    setBusy(true);
    setStatus(Strings.lessonEditor.saving);
    try {
      await saveLessonText(db, id, draft);
      changed();
      setLeaving(true);
    } catch (e) {
      setStatus(Strings.lessonEditor.saveFailed(e instanceof Error ? e.message : String(e)));
      setBusy(false);
    }
  }, [db, id, draft, changed]);

  /**
   * A change typed or pasted in the field. Android's own Paste (a long press) puts in the plain
   * text of a copied page; when that is what came in, it is put back as the page's Markdown.
   */
  function edit(next: string) {
    const inserted = insertion(draft ?? '', next);
    setDraft(next);
    if (readsClipboardAfterPaste && inserted && mayBePaste(inserted)) {
      void convertSystemPaste(inserted);
    }
  }

  // In the browser, a paste comes with its HTML: a copied page goes in as Markdown at once.
  const pasteRef = usePasteEvent((html, plain, at) => {
    const markdown = pastedText(html, plain);
    if (markdown === plain) return null;
    insertAt(markdown, at);
    setStatus(Strings.lessonEditor.pastedAsMarkdown);
    return markdown;
  });

  /** Puts `text` in place of `at` in the draft, with the next paste going after it. */
  function insertAt(text: string, at: Selection) {
    const current = draft ?? '';
    setDraft(current.slice(0, at.start) + text + current.slice(at.end));
    const after = at.start + text.length;
    setSelection({ start: after, end: after });
  }

  async function convertSystemPaste(inserted: Insertion) {
    let clipboard: [string, string];
    try {
      clipboard = await readClipboard();
    } catch {
      return; // The paste stays as it came in; typing never fails over the clipboard.
    }
    const markdown = markdownForPaste(inserted, ...clipboard);
    if (markdown === null) return;
    const end = inserted.start + inserted.text.length;
    // Only if the pasted text is still where it was put.
    setDraft((current) =>
      current !== null && current.slice(inserted.start, end) === inserted.text
        ? current.slice(0, inserted.start) + markdown + current.slice(end)
        : current,
    );
    setStatus(Strings.lessonEditor.pastedAsMarkdown);
  }

  async function paste() {
    const [html, plain] = await readClipboard();
    const text = pastedText(html, plain);
    if (!text.trim()) {
      setStatus(Strings.lessonEditor.clipboardEmpty);
      return;
    }
    setStatus('');
    const end = (draft ?? '').length;
    // Before the field has had a cursor, at the end.
    insertAt(text, selection ?? { start: end, end });
    setMode('markdown');
  }

  const options = useMemo(
    () => ({
      headerRight: () => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy || !dirty }}
          disabled={busy || !dirty}
          onPress={() => void save()}
          hitSlop={Spacing.two}
          style={({ pressed }) => [styles.headerButton, (pressed || busy || !dirty) && styles.dim]}>
          <ThemedText type="smallBold">{Strings.lessonEditor.save}</ThemedText>
        </Pressable>
      ),
    }),
    [busy, dirty, save],
  );

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={options} />
      <View style={styles.page}>
        {error && <ThemedText themeColor="textSecondary">{error.message}</ThemedText>}
        {data === null && (
          <ThemedText themeColor="textSecondary">{Strings.lessons.notFound}</ThemedText>
        )}
        {data && draft !== null && (
          <>
            <View style={styles.bar} accessibilityRole="tablist">
              {(['markdown', 'preview'] as const).map((m) => (
                <Pressable
                  key={m}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: mode === m }}
                  onPress={() => setMode(m)}
                  style={[styles.tab, mode === m && { backgroundColor: theme.backgroundSelected }]}>
                  <ThemedText type="smallBold">{Strings.lessonEditor[m]}</ThemedText>
                </Pressable>
              ))}
            </View>
            <View style={styles.actions}>
              <Button
                label={Strings.lessonEditor.paste}
                disabled={busy}
                onPress={() => void paste()}
              />
              {status !== '' && (
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  accessibilityLiveRegion="polite">
                  {status}
                </ThemedText>
              )}
            </View>
            {mode === 'markdown' ? (
              <TextInput
                ref={pasteRef}
                accessibilityLabel={Strings.lessonEditor.markdown}
                accessibilityHint={Strings.lessonEditor.pasteHelp}
                multiline
                value={draft}
                onChangeText={edit}
                // Read, never set: a controlled selection makes the cursor jump on Android.
                onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
                placeholder={Strings.lessonEditor.placeholder}
                placeholderTextColor={theme.textSecondary}
                textAlignVertical="top"
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
              />
            ) : (
              <ScrollView style={styles.preview} contentContainerStyle={styles.previewContent}>
                {draft.trim() === '' ? (
                  <ThemedText themeColor="textSecondary">
                    {Strings.lessonEditor.previewEmpty}
                  </ThemedText>
                ) : (
                  <LessonLanguageContext value={data.language}>
                    <MarkdownView text={draft} />
                  </LessonLanguageContext>
                )}
              </ScrollView>
            )}
          </>
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  page: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  bar: { flexDirection: 'row', gap: Spacing.one },
  tab: {
    minHeight: MinTouchSize,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
  },
  actions: { gap: Spacing.one },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.two,
    // Above the tab bar, which floats over the screen on the web.
    marginBottom: Spacing.three + BottomTabInset,
    fontSize: 16,
  },
  preview: { flex: 1 },
  previewContent: { gap: Spacing.three, paddingBottom: ScrollBottomPadding },
  headerButton: { paddingHorizontal: Spacing.two, paddingVertical: Spacing.one },
  dim: { opacity: 0.5 },
});

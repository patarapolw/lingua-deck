import { createContext, use, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { DestructiveTextColor, MinTouchSize, Spacing } from '@/constants/theme';
import { useSchemeName, useTheme } from '@/hooks/use-theme';

export type ConfirmOptions = {
  title: string;
  message: string;
  /** The button that goes ahead, such as "Delete". */
  confirm: string;
  /** Deletes or otherwise can't be undone: the confirm button is red. */
  destructive?: boolean;
};

export type NoticeOptions = { title: string; message: string };

type Confirm = (options: ConfirmOptions) => Promise<boolean>;
type Notice = (options: NoticeOptions) => Promise<void>;

/** What the dialog shows: a question with Cancel, or a notice with only OK. */
type Asked = ConfirmOptions & { cancellable: boolean };

const ConfirmContext = createContext<{ confirm: Confirm; notice: Notice } | null>(null);

function useDialogs() {
  const dialogs = use(ConfirmContext);
  if (!dialogs) throw new Error('useConfirm and useNotice need a ConfirmProvider above them');
  return dialogs;
}

/**
 * Asks the learner before going ahead. Resolves true when they confirm, false when they cancel,
 * tap outside the dialog or press Back. Needs a `ConfirmProvider` above it.
 */
export function useConfirm(): Confirm {
  return useDialogs().confirm;
}

/**
 * Tells the learner something, such as that deleting failed, with only an OK button. Resolves once
 * they close it. Needs a `ConfirmProvider` above it.
 */
export function useNotice(): Notice {
  return useDialogs().notice;
}

/**
 * Shows the dialogs `useConfirm` and `useNotice` ask for, drawn in React Native in the app's
 * colors. The app uses these instead of Android's `Alert`, which takes the host app's theme (Expo
 * Go's, which stays light) and does nothing on the web, and instead of the browser's `confirm` and
 * `alert`, which are unstyled and block the page. Lint keeps both out.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [asked, setAsked] = useState<Asked | null>(null);
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

  const show = useCallback(
    (options: Asked) =>
      new Promise<boolean>((resolve) => {
        // A dialog still open is answered "no" before the next one replaces it.
        resolveRef.current?.(false);
        resolveRef.current = resolve;
        setAsked(options);
      }),
    [],
  );
  const dialogs = useMemo(
    () => ({
      confirm: (options: ConfirmOptions) => show({ ...options, cancellable: true }),
      notice: async ({ title, message }: NoticeOptions) => {
        await show({ title, message, confirm: Strings.confirm.ok, cancellable: false });
      },
    }),
    [show],
  );
  const answer = (confirmed: boolean) => {
    const resolve = resolveRef.current;
    resolveRef.current = null;
    setAsked(null);
    resolve?.(confirmed);
  };

  return (
    <ConfirmContext value={dialogs}>
      {children}
      <Modal
        visible={asked !== null}
        transparent
        animationType="fade"
        onRequestClose={() => answer(false)}>
        {asked && <Dialog options={asked} onAnswer={answer} />}
      </Modal>
    </ConfirmContext>
  );
}

function Dialog({ options, onAnswer }: { options: Asked; onAnswer: (confirmed: boolean) => void }) {
  const theme = useTheme();
  const destructive = DestructiveTextColor[useSchemeName()];

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => onAnswer(false)}
        accessibilityRole="button"
        accessibilityLabel={options.cancellable ? Strings.confirm.cancel : Strings.confirm.close}
      />
      <View
        accessibilityViewIsModal
        style={[
          styles.dialog,
          { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
        ]}>
        <ThemedText type="subtitle" accessibilityRole="header" style={styles.title}>
          {options.title}
        </ThemedText>
        <ThemedText>{options.message}</ThemedText>
        <View style={styles.buttons}>
          {options.cancellable && (
            <DialogButton
              label={Strings.confirm.cancel}
              color={theme.text}
              onPress={() => onAnswer(false)}
            />
          )}
          <DialogButton
            label={options.confirm}
            color={options.destructive ? destructive : theme.text}
            onPress={() => onAnswer(true)}
          />
        </View>
      </View>
    </View>
  );
}

function DialogButton({
  label,
  color,
  onPress,
}: {
  label: string;
  color: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        pressed && { backgroundColor: theme.backgroundSelected },
      ]}>
      <ThemedText type="smallBold" style={{ color }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    gap: Spacing.three,
    padding: Spacing.four,
    paddingBottom: Spacing.three,
    borderRadius: Spacing.four,
    // Shadows don't show on a dark backdrop, so a border marks the edge.
    borderWidth: 1,
  },
  title: { fontSize: 20, lineHeight: 26 },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.two },
  // A floor, so a large system font grows the button instead of clipping it.
  button: {
    minHeight: MinTouchSize,
    minWidth: MinTouchSize,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
  },
});

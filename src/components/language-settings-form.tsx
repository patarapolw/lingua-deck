import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useDataChanged, useDatabase } from '@/data/context';
import {
  LanguageSettingKeys,
  LIMIT_MINIMUM,
  parseLimit,
  writeLanguageSetting,
  type LanguageSettings,
} from '@/data/settings';
import { DEFAULT_LIMITS } from '@/study/counts';
import { useTheme } from '@/hooks/use-theme';
import { languageName } from '@/languages/names';

type LimitField = 'maxReviews' | 'maxNewCards';

/** The highest limit: 999 is far past any day's study. */
const LIMIT_MAX = 999;

/** What a limit field keeps of what was typed or pasted: its digits, capped at LIMIT_MAX. */
const limitText = (text: string) => {
  const digits = text.replace(/[^0-9]/g, '');
  return digits !== '' && Number(digits) > LIMIT_MAX ? String(LIMIT_MAX) : digits;
};
type Field = LimitField | 'aiInstructions';

function Checkbox(props: {
  label: string;
  a11yLabel: string;
  checked: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={props.a11yLabel}
      accessibilityState={{ checked: props.checked }}
      onPress={props.onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.checkbox, pressed && styles.pressed]}>
      <ThemedText>{props.checked ? '☑' : '☐'}</ThemedText>
      <ThemedText type="small">{props.label}</ThemedText>
    </Pressable>
  );
}

/**
 * One language's settings. Each field saves when it loses focus. Render it with
 * `key={settings.language}`, so switching language starts a fresh form with that language's values.
 */
export function LanguageSettingsForm({ settings }: { settings: LanguageSettings }) {
  const db = useDatabase();
  const changed = useDataChanged();
  const theme = useTheme();
  const [values, setValuesState] = useState({
    // With no limit, the field shows the default, so unticking "No limit" starts from it.
    maxReviews: String(settings.limits.maxReviews ?? DEFAULT_LIMITS.maxReviews),
    maxNewCards: String(settings.limits.maxNewCards ?? DEFAULT_LIMITS.maxNewCards),
    aiInstructions: settings.aiInstructions,
  });
  // What was typed last, for save(): a field can lose focus before React has re-rendered with the
  // latest keystroke, so the `values` of that render could be one change behind.
  const latest = useRef(values);
  const setValues = (update: (v: typeof values) => typeof values) =>
    setValuesState((v) => (latest.current = update(v)));
  const [noLimit, setNoLimit] = useState({
    maxReviews: settings.limits.maxReviews === null,
    maxNewCards: settings.limits.maxNewCards === null,
  });
  const [message, setMessage] = useState<{ field: Field; text: string } | null>(null);

  /** Ticks or unticks "No limit": saves null, or the number in the field (the default if it isn't one). */
  async function toggleNoLimit(field: LimitField) {
    const unlimited = !noLimit[field];
    setNoLimit((n) => ({ ...n, [field]: unlimited }));
    const typed = parseLimit(latest.current[field], LIMIT_MINIMUM[field]) ?? DEFAULT_LIMITS[field];
    if (!unlimited) setValues((v) => ({ ...v, [field]: String(typed) }));
    await writeLanguageSetting(
      db,
      settings.language,
      LanguageSettingKeys[field],
      unlimited ? null : typed,
    );
    setMessage({ field, text: Strings.settings.saved });
    changed();
  }

  async function save(field: Field) {
    const typed = latest.current;
    if (field === 'aiInstructions') {
      await writeLanguageSetting(
        db,
        settings.language,
        LanguageSettingKeys.aiInstructions,
        typed.aiInstructions,
      );
    } else {
      let limit = parseLimit(typed[field], LIMIT_MINIMUM[field]);
      if (limit === null) {
        setMessage({ field, text: Strings.settings.invalidNumber(LIMIT_MINIMUM[field]) });
        return;
      }
      // New cards may not be more than reviews: whichever field is left, new is cut to reviews.
      const reviews = noLimit.maxReviews
        ? null
        : parseLimit(typed.maxReviews, LIMIT_MINIMUM.maxReviews);
      const newCards = noLimit.maxNewCards
        ? null
        : parseLimit(typed.maxNewCards, LIMIT_MINIMUM.maxNewCards);
      const cutNew = field === 'maxNewCards' && reviews !== null && limit > reviews;
      if (cutNew) limit = reviews;
      const saved = limit;
      setValues((v) => ({ ...v, [field]: String(saved) }));
      await writeLanguageSetting(db, settings.language, LanguageSettingKeys[field], saved);

      if (field === 'maxReviews' && newCards !== null && newCards > saved) {
        setValues((v) => ({ ...v, maxNewCards: String(saved) }));
        await writeLanguageSetting(db, settings.language, LanguageSettingKeys.maxNewCards, saved);
        setMessage({ field: 'maxNewCards', text: Strings.settings.newCutToReviews(saved) });
        changed();
        return;
      }
      if (cutNew) {
        setMessage({ field, text: Strings.settings.newCutToReviews(saved) });
        changed();
        return;
      }
    }
    setMessage({ field, text: Strings.settings.saved });
    changed();
  }

  // New cards past the review limit: each starts a card that then needs reviews.
  const reviewLimit = noLimit.maxReviews ? null : parseLimit(values.maxReviews, 1);
  const newLimit = noLimit.maxNewCards ? null : parseLimit(values.maxNewCards, 0);
  const newCardsWarning =
    reviewLimit !== null && (noLimit.maxNewCards || (newLimit !== null && newLimit > reviewLimit))
      ? Strings.settings.moreNewThanReviews(newLimit, reviewLimit)
      : null;

  const inputStyle = [styles.input, { color: theme.text, borderColor: theme.backgroundSelected }];
  const note = (field: Field) =>
    message?.field === field && (
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
        {message.text}
      </ThemedText>
    );
  const limitField = (field: LimitField, label: string) => (
    <View style={styles.field}>
      <ThemedText type="small">{label}</ThemedText>
      <View style={styles.limitRow}>
        <TextInput
          accessibilityLabel={label}
          accessibilityState={{ disabled: noLimit[field] }}
          editable={!noLimit[field]}
          keyboardType="number-pad"
          value={values[field]}
          // Only digits get in: a minus sign, a decimal point, spaces or pasted text are dropped.
          // Not maxLength: on Android it would cut a pasted 1234567 to 123, not cap it at 999.
          onChangeText={(text) => setValues((v) => ({ ...v, [field]: limitText(text) }))}
          onEndEditing={() => save(field)}
          style={[inputStyle, styles.number, noLimit[field] && styles.disabled]}
        />
        <Checkbox
          label={Strings.settings.noLimit}
          a11yLabel={Strings.settings.noLimitFor(label)}
          checked={noLimit[field]}
          onPress={() => toggleNoLimit(field)}
        />
      </View>
      {note(field)}
    </View>
  );

  return (
    <View style={styles.form}>
      <ThemedText type="smallBold" accessibilityRole="header">
        {Strings.settings.languageHeading(languageName(settings.language))}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {Strings.settings.languageHelp}
      </ThemedText>
      {limitField('maxReviews', Strings.settings.maxReviews)}
      {limitField('maxNewCards', Strings.settings.maxNewCards)}
      {newCardsWarning && (
        <ThemedText type="small" accessibilityLiveRegion="polite" style={styles.warning}>
          {newCardsWarning}
        </ThemedText>
      )}
      <View style={styles.field}>
        <ThemedText type="small">{Strings.settings.aiInstructions}</ThemedText>
        <TextInput
          accessibilityLabel={Strings.settings.aiInstructions}
          accessibilityHint={Strings.settings.aiInstructionsHelp}
          multiline
          value={values.aiInstructions}
          onChangeText={(text) => setValues((v) => ({ ...v, aiInstructions: text }))}
          onEndEditing={() => save('aiInstructions')}
          style={[inputStyle, styles.multiline]}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {Strings.settings.aiInstructionsHelp}
        </ThemedText>
        {note('aiInstructions')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.two },
  field: { gap: Spacing.one },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    fontSize: 16,
  },
  number: { width: 120 },
  disabled: { opacity: 0.4 },
  warning: { color: '#B45309' },
  limitRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  checkbox: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  pressed: { opacity: 0.6 },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
});

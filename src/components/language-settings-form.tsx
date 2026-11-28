import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useDataChanged, useDatabase } from '@/data/context';
import {
  LanguageSettingKeys,
  parseLimit,
  writeLanguageSetting,
  type LanguageSettings,
} from '@/data/settings';
import { useTheme } from '@/hooks/use-theme';
import { languageName } from '@/languages/names';

type Field = 'maxReviews' | 'maxNewCards' | 'aiInstructions';

/**
 * One language's settings. Each field saves when it loses focus. Render it with
 * `key={settings.language}`, so switching language starts a fresh form with that language's values.
 */
export function LanguageSettingsForm({ settings }: { settings: LanguageSettings }) {
  const db = useDatabase();
  const changed = useDataChanged();
  const theme = useTheme();
  const [values, setValuesState] = useState({
    maxReviews: String(settings.limits.maxReviews),
    maxNewCards: String(settings.limits.maxNewCards),
    aiInstructions: settings.aiInstructions,
  });
  // What was typed last, for save(): a field can lose focus before React has re-rendered with the
  // latest keystroke, so the `values` of that render could be one change behind.
  const latest = useRef(values);
  const setValues = (update: (v: typeof values) => typeof values) =>
    setValuesState((v) => (latest.current = update(v)));
  const [message, setMessage] = useState<{ field: Field; text: string } | null>(null);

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
      const limit = parseLimit(typed[field]);
      if (limit === null) {
        setMessage({ field, text: Strings.settings.invalidNumber });
        return;
      }
      setValues((v) => ({ ...v, [field]: String(limit) }));
      await writeLanguageSetting(db, settings.language, LanguageSettingKeys[field], limit);
    }
    setMessage({ field, text: Strings.settings.saved });
    changed();
  }

  const inputStyle = [styles.input, { color: theme.text, borderColor: theme.backgroundSelected }];
  const note = (field: Field) =>
    message?.field === field && (
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
        {message.text}
      </ThemedText>
    );
  const limitField = (field: 'maxReviews' | 'maxNewCards', label: string) => (
    <View style={styles.field}>
      <ThemedText type="small">{label}</ThemedText>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={Strings.settings.limitHelp}
        keyboardType="number-pad"
        value={values[field]}
        onChangeText={(text) => setValues((v) => ({ ...v, [field]: text }))}
        onEndEditing={() => save(field)}
        style={[inputStyle, styles.number]}
      />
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
      <ThemedText type="small" themeColor="textSecondary">
        {Strings.settings.limitHelp}
      </ThemedText>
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
  multiline: { minHeight: 96, textAlignVertical: 'top' },
});

import { Stack } from 'expo-router';

import { Strings } from '@/constants/strings';

/**
 * The Lessons tab: the list, a lesson opened over it with a back button, and the lesson's Markdown
 * editor over that.
 */
export default function LessonsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false, title: Strings.lessons.back }} />
      <Stack.Screen name="lessons/[id]/index" options={{ title: '' }} />
      <Stack.Screen name="lessons/[id]/edit" options={{ title: Strings.lessonEditor.title }} />
    </Stack>
  );
}

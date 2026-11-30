import { Stack } from 'expo-router';

import { Strings } from '@/constants/strings';

/** The Lessons tab: the list, and a lesson opened over it with a back button. */
export default function LessonsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false, title: Strings.lessons.back }} />
      <Stack.Screen name="lessons/[id]" options={{ title: '' }} />
    </Stack>
  );
}

import { Stack } from 'expo-router';

import { Strings } from '@/constants/strings';

/** The Discussions tab: the list, and a discussion opened over it with a back button. */
export default function DiscussionsLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ headerShown: false, title: Strings.discussions.back }}
      />
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  );
}

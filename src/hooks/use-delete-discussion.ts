import { useCallback } from 'react';
import { Alert } from 'react-native';

import { deleteDiscussion } from '@/ai/discussions';
import { Strings } from '@/constants/strings';
import { useDatabase, useDataChanged } from '@/data/context';

/** Asks before deleting the discussion about `title`. Resolves true to go ahead. */
function confirmDelete(title: string): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(
      Strings.discussions.deleteTitle,
      Strings.discussions.deleteMessage(title),
      [
        { text: Strings.discussions.cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: Strings.discussions.delete, style: 'destructive', onPress: () => resolve(true) },
      ],
      // Dismissed by tapping outside it or with Back, on Android: nothing deleted.
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

/**
 * Deletes a discussion once the user confirms, then reloads what screens show. Resolves true
 * once it is deleted; false when they cancel, or when deleting failed (they are told).
 *
 * On the web, `Alert.alert` does nothing, so nothing is ever deleted there (see #16 for the same
 * gap in Settings).
 */
export function useDeleteDiscussion() {
  const db = useDatabase();
  const changed = useDataChanged();
  return useCallback(
    async (discussion: { id: number; title: string }) => {
      if (!(await confirmDelete(discussion.title))) return false;
      try {
        await deleteDiscussion(db, discussion.id);
      } catch (error) {
        Alert.alert(
          Strings.discussions.deleteFailed(error instanceof Error ? error.message : String(error)),
        );
        return false;
      }
      changed();
      return true;
    },
    [db, changed],
  );
}

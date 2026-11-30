import { useCallback } from 'react';
import { Alert } from 'react-native';

import { deleteDiscussion } from '@/ai/discussions';
import { useConfirm } from '@/components/confirm-dialog';
import { Strings } from '@/constants/strings';
import { useDatabase, useDataChanged } from '@/data/context';

/**
 * Deletes a discussion once the user confirms, in the app's own dialog (see `useConfirm`), then
 * reloads what screens show. Resolves true once it is deleted; false when they cancel, or when
 * deleting failed (they are told).
 *
 * A failure is still told with `Alert.alert`, which takes Expo Go's light theme on Android and does
 * nothing on the web.
 */
export function useDeleteDiscussion() {
  const db = useDatabase();
  const changed = useDataChanged();
  const confirm = useConfirm();
  return useCallback(
    async (discussion: { id: number; title: string }) => {
      const confirmed = await confirm({
        title: Strings.discussions.deleteTitle,
        message: Strings.discussions.deleteMessage(discussion.title),
        confirm: Strings.discussions.delete,
        destructive: true,
      });
      if (!confirmed) return false;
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
    [db, changed, confirm],
  );
}

import { useCallback } from 'react';

import { deleteDiscussion } from '@/ai/discussions';
import { useConfirm, useNotice } from '@/components/confirm-dialog';
import { Strings } from '@/constants/strings';
import { useDatabase, useDataChanged } from '@/data/context';

/**
 * Deletes a discussion once the user confirms, in the app's own dialog (see `useConfirm`), then
 * reloads what screens show. Resolves true once it is deleted; false when they cancel, or when
 * deleting failed (they are told, in the same kind of dialog).
 */
export function useDeleteDiscussion() {
  const db = useDatabase();
  const changed = useDataChanged();
  const confirm = useConfirm();
  const notice = useNotice();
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
        await notice({
          title: Strings.discussions.deleteFailedTitle,
          message: Strings.discussions.deleteFailed(
            error instanceof Error ? error.message : String(error),
          ),
        });
        return false;
      }
      changed();
      return true;
    },
    [db, changed, confirm, notice],
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigation } from 'expo-router';

export interface UseUnsavedChangesGuardOptions {
  isDirty: boolean;
  isSubmitting?: boolean;
}

export interface UnsavedChangesGuardState {
  dialogVisible: boolean;
  confirmDiscard: () => void;
  cancelDiscard: () => void;
  /** Call immediately before programmatic navigation after a successful save. */
  allowNextNavigation: () => void;
  /** Wrap manual Back/Cancel presses so clean forms exit immediately and dirty forms prompt. */
  requestNavigation: (navigateAction: () => void) => void;
}

/**
 * Intercepts hardware Back, swipe-back, and explicit Cancel actions when a form has
 * unsaved edits, exposing declarative state for `<ConfirmDialog />`.
 */
export function useUnsavedChangesGuard({
  isDirty,
  isSubmitting = false,
}: UseUnsavedChangesGuardOptions): UnsavedChangesGuardState {
  const navigation = useNavigation();
  const [dialogVisible, setDialogVisible] = useState(false);
  const bypassRef = useRef(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const shouldBlock = isDirty && !isSubmitting;

  useEffect(() => {
    if (!shouldBlock) {
      return;
    }
    const nav = navigation as unknown as {
      addListener?: (
        event: string,
        cb: (event: { preventDefault: () => void; data: { action: unknown } }) => void
      ) => () => void;
      dispatch?: (action: unknown) => void;
    };

    if (!nav || typeof nav.addListener !== 'function') {
      return;
    }

    const unsubscribe = nav.addListener(
      'beforeRemove',
      (event: { preventDefault: () => void; data: { action: unknown } }) => {
        if (bypassRef.current) {
          return;
        }
        event.preventDefault();
        pendingActionRef.current = () => {
          if (typeof nav.dispatch === 'function') {
            nav.dispatch(event.data.action);
          }
        };
        setDialogVisible(true);
      }
    );

    return unsubscribe;
  }, [navigation, shouldBlock]);

  const allowNextNavigation = useCallback(() => {
    bypassRef.current = true;
    setDialogVisible(false);
  }, []);

  const requestNavigation = useCallback(
    (navigateAction: () => void) => {
      if (!shouldBlock || bypassRef.current) {
        navigateAction();
        return;
      }
      pendingActionRef.current = navigateAction;
      setDialogVisible(true);
    },
    [shouldBlock]
  );

  const confirmDiscard = useCallback(() => {
    bypassRef.current = true;
    setDialogVisible(false);
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    action?.();
  }, []);

  const cancelDiscard = useCallback(() => {
    pendingActionRef.current = null;
    setDialogVisible(false);
  }, []);

  return {
    dialogVisible,
    confirmDiscard,
    cancelDiscard,
    allowNextNavigation,
    requestNavigation,
  };
}

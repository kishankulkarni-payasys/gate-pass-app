import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
// @ts-ignore React Native's generated declarations are not resolved with the current moduleResolution.
import { Modal, StyleSheet, Text, View } from 'react-native';

// This project's tsconfig has no "dom"/"node" lib, so these RN globals aren't declared for tsc
// even though they exist at runtime.
declare const setTimeout: (handler: () => void, timeout?: number) => unknown;
declare const clearTimeout: (id: unknown) => void;

type ToastType = 'success' | 'error';

interface ToastState {
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const TOAST_DURATION_MS = 2800;

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<unknown>(null);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, type });
    timerRef.current = setTimeout(() => setToast(null), TOAST_DURATION_MS);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* A transparent Modal, so the toast stacks above any other open Modal (machine/user/movement dialogs etc). */}
      <Modal visible={toast !== null} transparent animationType="fade" onRequestClose={() => setToast(null)}>
        <View style={styles.overlay} pointerEvents="none">
          {toast ? (
            <View style={[styles.toast, toast.type === 'error' ? styles.toastError : styles.toastSuccess]}>
              <Text style={styles.toastText}>{toast.message}</Text>
            </View>
          ) : null}
        </View>
      </Modal>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 48, paddingHorizontal: 20 },
  toast: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10, maxWidth: '100%' },
  toastSuccess: { backgroundColor: '#1f8a4c' },
  toastError: { backgroundColor: '#c0392b' },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
});

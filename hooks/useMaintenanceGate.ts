// hooks/useMaintenanceGate.ts
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";
import { fetchMaintenanceStatus, MaintenancePayload } from "@lib/maintenance/api";

type State = {
  visible: boolean;
  payload: MaintenancePayload | null;
  checking: boolean;
};

export function useMaintenanceGate() {
  const [state, setState] = useState<State>({
    visible: false,
    payload: null,
    checking: false,
  });

  const appState = useRef<AppStateStatus>(AppState.currentState);
  const mounted = useRef(true);

  const check = useCallback(async () => {
    setState((s) => ({ ...s, checking: true }));
    try {
      const payload = await fetchMaintenanceStatus();
      if (!mounted.current) return;

      setState({
        visible: payload.maintenance === true,
        payload,
        checking: false,
      });
    } catch (e) {
      // kalau API error: default jangan nge-block user (biar app tetap bisa dipakai)
      if (!mounted.current) return;
      setState((s) => ({ ...s, checking: false }));
    }
  }, []);

  const dismiss = useCallback(() => {
    setState((s) => {
      const allowClose = s.payload?.allow_close !== false;
      if (!allowClose) return s; // forced maintenance → ga boleh ditutup
      return { ...s, visible: false };
    });
  }, []);

  useEffect(() => {
    mounted.current = true;

    // 1) check sekali saat mount
    void check();

    // 2) check saat app kembali ke foreground
    const sub = AppState.addEventListener("change", (next) => {
      const prev = appState.current;
      appState.current = next;

      if (prev.match(/inactive|background/) && next === "active") {
        void check();
      }
    });

    // 3) polling
    const interval = setInterval(() => void check(), 60_000);

    return () => {
      mounted.current = false;
      sub.remove();
      clearInterval(interval);
    };
  }, [check]);

  return {
    maintenanceVisible: state.visible,
    maintenancePayload: state.payload,
    maintenanceChecking: state.checking,
    retryMaintenance: check,
    dismissMaintenance: dismiss,
  };
}

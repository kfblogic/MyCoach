// hooks/useMaintenanceGate.ts
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";
import { fetchMaintenanceStatus, MaintenancePayload } from "@lib/maintenance/api";
import { supabase } from "@lib/supabase";

type State = {
  visible: boolean;
  payload: MaintenancePayload | null;
  checking: boolean;
};

function mapRowToPayload(row: any): MaintenancePayload {
  return {
    maintenance: !!row?.maintenance,
    allow_close: row?.allow_close !== false,

    title: row?.title ?? "Maintenance",
    subtitle: row?.subtitle ?? "Aplikasi sedang dalam perbaikan sistem.",
    message:
      row?.message ??
      "Kami sedang melakukan pemeliharaan untuk meningkatkan keamanan, performa, dan stabilitas layanan.",
    etaText: row?.eta_text ?? "Silakan coba beberapa saat lagi.",
    reasonItems: Array.isArray(row?.reason_items) ? row.reason_items : [],
    updatedAt: row?.updated_at,
  };
}

export function useMaintenanceGate() {
  const [state, setState] = useState<State>({
    visible: false,
    payload: null,
    checking: false,
  });

  const appState = useRef<AppStateStatus>(AppState.currentState);
  const mounted = useRef(true);
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const check = useCallback(async () => {
    setState((s) => ({ ...s, checking: true }));
    try {
      const payload = await fetchMaintenanceStatus(); // dari API kamu
      if (!mounted.current) return;

      setState({
        visible: payload.maintenance === true,
        payload,
        checking: false,
      });
    } catch {
      if (!mounted.current) return;
      setState((s) => ({ ...s, checking: false }));
    }
  }, []);

  useEffect(() => {
    mounted.current = true;

    // 1) initial check (API)
    void check();

    // 2) REALTIME subscribe ke perubahan app_status id=1
    const channel = supabase
      .channel(`rt-app-status:${instanceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "app_status",
          filter: "id=eq.1",
        },
        (payload) => {
          if (!mounted.current) return;

          // payload.new ada saat UPDATE/INSERT
          const row = (payload as any).new;
          if (!row) return;

          const mapped = mapRowToPayload(row);

          setState({
            visible: mapped.maintenance === true,
            payload: mapped,
            checking: false,
          });
        }
      )
      .subscribe((status) => {
        // optional log
        // console.log("[maintenance realtime] status:", status);
      });

    // 3) saat app balik ke foreground, re-check sekali (biar sync kalau sempat miss event)
    const sub = AppState.addEventListener("change", (next) => {
      const prev = appState.current;
      appState.current = next;

      if (prev.match(/inactive|background/) && next === "active") {
        void check();
      }
    });

    return () => {
      mounted.current = false;
      sub.remove();
      supabase.removeChannel(channel);
    };
  }, [check]);

  return {
    maintenanceVisible: state.visible,
    maintenancePayload: state.payload,
    maintenanceChecking: state.checking,
    retryMaintenance: check,
  };
}

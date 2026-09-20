// lib/ScaledModal.tsx
// Pengganti `Modal` bawaan RN (alias di metro.config.js): mencatat modal yang terbuka ke
// lib/modalStack.ts, dan modal TERATAS merender popup AppAlert inline. Tanpa ini, di iOS
// showAppAlert() yang dipanggil saat modal lain terbuka tidak tampil (satu modal native saja).
import React, { useEffect, useId } from "react";
import { View } from "react-native";
import { InlineAppAlert } from "@components/ui/AppAlert";
import { touchActivity } from "@lib/security/activityBus";
import { useModalStack } from "./modalStack";

// Path ini dilewatkan alias (asal impor = file ini) sehingga menunjuk ke Modal asli RN.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ModalImpl: React.ComponentType<any> = require("react-native/Libraries/Modal/Modal").default;

function TrackedModal(props: any) {
  const id = useId();
  const visible = props.visible !== false;
  const push = useModalStack((s) => s.push);
  const pop = useModalStack((s) => s.pop);
  const isTop = useModalStack((s) => s.ids[s.ids.length - 1] === id);

  useEffect(() => {
    if (!visible) return;
    push(id);
    return () => pop(id);
  }, [visible, id, push, pop]);

  // Modal = window native terpisah: sentuhan di dalamnya TIDAK sampai ke View akar AppLockGate,
  // jadi user yang aktif di dalam modal tetap dianggap idle dan terkunci. Tangkap sentuhan di sini.
  return (
    <ModalImpl {...props}>
      <View
        style={{ flex: 1 }}
        pointerEvents="box-none"
        onStartShouldSetResponderCapture={() => {
          touchActivity();
          return false;
        }}
        onMoveShouldSetResponderCapture={() => {
          touchActivity();
          return false;
        }}
      >
        {props.children}
        {visible && isTop ? <InlineAppAlert /> : null}
      </View>
    </ModalImpl>
  );
}

export default function ScaledModal(props: any) {
  // AppAlertHost sendiri memakai <Modal noTrack> supaya tidak dihitung sebagai modal aplikasi.
  if (props.noTrack) {
    const { noTrack: _n, ...rest } = props;
    return <ModalImpl {...rest} />;
  }
  return <TrackedModal {...props} />;
}

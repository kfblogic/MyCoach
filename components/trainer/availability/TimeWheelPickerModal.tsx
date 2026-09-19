import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Modal, TouchableOpacity, FlatList, StyleSheet, useWindowDimensions } from "react-native";
import { C } from "@components/auth/AuthTokens";

type Props = {
  visible: boolean;
  title: string;
  initialTime: Date;
  onCancel: () => void;
  onConfirm: (d: Date) => void;
  /**
   * Render sebagai overlay biasa (View absolut), BUKAN <Modal>. Wajib dipakai saat
   * picker ini dibuka dari dalam <Modal> lain (mis. AddEditServiceModal): di iOS dua
   * <Modal> RN tidak boleh nunjuk bersamaan, yang kedua gagal muncul diam-diam.
   */
  inline?: boolean;
};

export default function TimeWheelPickerModal(props: Props) {
  const { visible, title, initialTime, onCancel, onConfirm, inline } = props;

  const { width, height } = useWindowDimensions();
  const modalWidth = Math.min(520, width - 24);
  const wheelHeight = Math.min(320, Math.max(220, Math.floor(height * 0.35)));
  const itemHeight = 44;

  const HOURS = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const MINUTES = useMemo(() => [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], []);

  const hourRef = useRef<FlatList<number>>(null);
  const minuteRef = useRef<FlatList<number>>(null);

  const [tempTime, setTempTime] = useState(new Date(initialTime));
  const [hourIdx, setHourIdx] = useState(initialTime.getHours());
  const [minuteIdx, setMinuteIdx] = useState(Math.max(0, MINUTES.indexOf(initialTime.getMinutes())));

  useEffect(() => {
    if (!visible) return;
    const base = new Date(initialTime);
    setTempTime(base);
    const hh = base.getHours();
    const mmIdx = Math.max(0, MINUTES.indexOf(base.getMinutes()));
    setHourIdx(hh);
    setMinuteIdx(mmIdx);

    requestAnimationFrame(() => {
      hourRef.current?.scrollToOffset({ offset: itemHeight * hh, animated: false });
      minuteRef.current?.scrollToOffset({ offset: itemHeight * mmIdx, animated: false });
    });
  }, [visible, initialTime, MINUTES]);

  const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);
  const offsetToIdx = (offsetY: number) => Math.round(offsetY / itemHeight);

  const renderWheelItem = (value: number, selected: boolean) => (
    <View style={{ height: itemHeight, justifyContent: "center" }}>
      <Text
        style={{
          textAlign: "center",
          fontSize: 20,
          color: selected ? C.primary : C.textSecondary,
          fontWeight: selected ? "700" : "400",
        }}
      >
        {String(value).padStart(2, "0")}
      </Text>
    </View>
  );

  const onHourScroll = (e: any) => {
    const idx = clamp(offsetToIdx(e.nativeEvent.contentOffset.y), 0, HOURS.length - 1);
    setHourIdx(idx);
  };

  const onMinuteScroll = (e: any) => {
    const idx = clamp(offsetToIdx(e.nativeEvent.contentOffset.y), 0, MINUTES.length - 1);
    setMinuteIdx(idx);
  };

  const onHourSnap = (e: any) => {
    const idx = clamp(offsetToIdx(e.nativeEvent.contentOffset.y), 0, HOURS.length - 1);
    setHourIdx(idx);
    const h = HOURS[idx];
    const d = new Date(tempTime);
    d.setHours(h);
    setTempTime(d);
  };

  const onMinuteSnap = (e: any) => {
    const idx = clamp(offsetToIdx(e.nativeEvent.contentOffset.y), 0, MINUTES.length - 1);
    setMinuteIdx(idx);
    const m = MINUTES[idx];
    const d = new Date(tempTime);
    d.setMinutes(m);
    setTempTime(d);
  };

  const content = (
      <View className="flex-1 bg-black/70 justify-center items-center px-3">
        <View
          className="rounded-2xl border"
          style={{ width: modalWidth, padding: 16, backgroundColor: C.surface, borderColor: C.border }}
        >
          <Text style={{ color: C.primary, textAlign: "center", fontWeight: "700", fontSize: 22, marginBottom: 12 }}>{title}</Text>

          <View style={{ alignItems: "center" }}>
            <View
              style={{
                position: "absolute",
                top: (wheelHeight - itemHeight) / 2,
                width: modalWidth - 32,
                height: itemHeight,
                borderTopWidth: 1,
                borderBottomWidth: 1,
                borderColor: "rgba(239,211,106,0.25)",
                zIndex: 1,
              }}
            />
          </View>

          <View className="flex-row justify-center items-center">
            <FlatList
              ref={hourRef}
              data={HOURS}
              keyExtractor={(v) => `h-${v}`}
              showsVerticalScrollIndicator={false}
              style={{ height: wheelHeight, width: 80 }}
              contentContainerStyle={{
                paddingTop: (wheelHeight - itemHeight) / 2,
                paddingBottom: (wheelHeight - itemHeight) / 2,
              }}
              getItemLayout={(_, index) => ({ length: itemHeight, offset: itemHeight * index, index })}
              snapToInterval={itemHeight}
              decelerationRate="fast"
              onScroll={onHourScroll}
              onMomentumScrollEnd={onHourSnap}
              scrollEventThrottle={16}
              nestedScrollEnabled
              renderItem={({ item, index }) => renderWheelItem(item, index === hourIdx)}
            />

            <Text style={{ color: C.primary, fontSize: 28, marginHorizontal: 12, fontWeight: "700" }}>:</Text>

            <FlatList
              ref={minuteRef}
              data={MINUTES}
              keyExtractor={(v) => `m-${v}`}
              showsVerticalScrollIndicator={false}
              style={{ height: wheelHeight, width: 80 }}
              contentContainerStyle={{
                paddingTop: (wheelHeight - itemHeight) / 2,
                paddingBottom: (wheelHeight - itemHeight) / 2,
              }}
              getItemLayout={(_, index) => ({ length: itemHeight, offset: itemHeight * index, index })}
              snapToInterval={itemHeight}
              decelerationRate="fast"
              onScroll={onMinuteScroll}
              onMomentumScrollEnd={onMinuteSnap}
              scrollEventThrottle={16}
              nestedScrollEnabled
              renderItem={({ item, index }) => renderWheelItem(item, index === minuteIdx)}
            />
          </View>

          <View className="flex-row mt-5">
            <TouchableOpacity
              onPress={onCancel}
              className="flex-1 py-3 rounded-xl border mr-2"
              style={{ backgroundColor: C.surfaceAlt, borderColor: C.border }}
              activeOpacity={0.9}
            >
              <Text style={{ textAlign: "center", color: C.primary, fontWeight: "600" }}>Batal</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onConfirm(tempTime)}
              className="flex-1 py-3 rounded-xl ml-2"
              style={{ backgroundColor: C.primary }}
              activeOpacity={0.9}
            >
              <Text style={{ textAlign: "center", color: C.bg, fontWeight: "700" }}>Simpan</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
  );

  if (inline) {
    return visible ? <View style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]}>{content}</View> : null;
  }
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      {content}
    </Modal>
  );
}

import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Modal, TouchableOpacity, FlatList, useWindowDimensions } from "react-native";
import { useTheme } from "@hooks/useTheme";

type Props = {
  visible: boolean;
  title: string;
  initialTime: Date;
  onCancel: () => void;
  onConfirm: (d: Date) => void;
};

export default function TimeWheelPickerModal(props: Props) {
  const { visible, title, initialTime, onCancel, onConfirm } = props;
  const { colors } = useTheme();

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
        className={`text-center text-xl ${selected ? "text-[#E7CA66] font-bold" : ""}`}
        style={{ color: selected ? "#E7CA66" : colors.subtext }}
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

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View className="flex-1 bg-black/70 justify-center items-center px-3">
        <View
          className="rounded-2xl border"
          style={{ width: modalWidth, padding: 16, backgroundColor: colors.surface, borderColor: colors.border }}
        >
          <Text className="text-[#E7CA66] text-center font-bold text-2xl mb-3">{title}</Text>

          <View style={{ alignItems: "center" }}>
            <View
              style={{
                position: "absolute",
                top: (wheelHeight - itemHeight) / 2,
                width: modalWidth - 32,
                height: itemHeight,
                borderTopWidth: 1,
                borderBottomWidth: 1,
                borderColor: "rgba(231,202,102,0.25)",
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

            <Text className="text-[#E7CA66] text-3xl mx-3 font-bold">:</Text>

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
              style={{ backgroundColor: colors.input, borderColor: colors.border }}
              activeOpacity={0.9}
            >
              <Text className="text-center text-[#E7CA66] font-semibold">Batal</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onConfirm(tempTime)}
              className="flex-1 py-3 rounded-xl bg-[#E7CA66] ml-2"
              activeOpacity={0.9}
            >
              <Text className="text-center text-black font-bold">Simpan</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

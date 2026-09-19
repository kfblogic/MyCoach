// SessionAttachmentsModal.tsx
// Grid foto sesi (Active & Completed Bookings) — plan/Bookings/Active
// Bookings/Attachments.md & Completed Bookings/Attachments.md.
// Catatan: Figma "Attachments.png" sebenarnya bukan photo-grid (cuma
// empty-state / link Health Assessment+evaluasi) — fitur ini dibangun
// ikut teks plan.md atas permintaan eksplisit, bukan Figma.

import React, { useCallback, useEffect, useState } from "react";
import {
  View, Text, TouchableOpacity, Modal, Image, ScrollView, FlatList,
  ActivityIndicator, Dimensions, Share,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { File, Directory, Paths } from "expo-file-system";
import { CrossIcon as XMarkIcon, AddIcon as PlusIcon, TrashIconFigma as TrashIcon, DownloadIcon as ArrowDownTrayIcon, UploadIcon as ShareIcon, AttachmentIcon as PaperClipIcon } from "@lib/icons";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import {
  loadReportPhotos, loadManualAttachments, uploadManualAttachment, deleteManualAttachment,
  type Attachment,
} from "@lib/trainer/bookingAttachmentActions";
import { showAppAlert } from "@components/ui/AppAlert";

const GOLD_LIGHT = "#E7CA66";
const CARD = "#1A1812";
const CARD2 = "#1F1E1A";
const TEXT = "#F3E8C9";
const TEXT_SUB = "#A89060";
const BORDER = "#2E2A1E";
const { width: SW } = Dimensions.get("window");

export interface SessionAttachmentsModalProps {
  visible: boolean;
  bookingId: string;
  trainerId: string;
  mode: "active" | "completed";
  onClose: () => void;
}

export default function SessionAttachmentsModal({
  visible, bookingId, trainerId, mode, onClose,
}: SessionAttachmentsModalProps) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<Attachment[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [manual, reports] = await Promise.all([
        loadManualAttachments(bookingId),
        loadReportPhotos(bookingId),
      ]);
      setItems([...manual, ...reports]);
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Gagal Memuat", message: e?.message || "Tidak bisa memuat attachments." });
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => { if (visible) reload(); }, [visible, reload]);

  const handleUpload = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { showAppAlert({ type: "warning", title: "Izin Ditolak", message: "Izinkan akses galeri untuk upload foto." }); return; }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"], allowsMultipleSelection: true, quality: 0.8,
    });
    if (res.canceled || !res.assets?.length) return;
    setBusy(true);
    try {
      for (const asset of res.assets) {
        await uploadManualAttachment(bookingId, trainerId, asset.uri);
      }
      await reload();
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Gagal Upload", message: e?.message || "Tidak bisa upload foto." });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = (item: Attachment) => {
    if (!item.deletable) return;
    showAppAlert({
      type: "warning",
      title: "Hapus Foto",
      message: "Yakin hapus foto ini?",
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus", style: "destructive", onPress: async () => {
            setBusy(true);
            try {
              await deleteManualAttachment(item.id, item.storagePath);
              await reload();
            } catch (e: any) {
              showAppAlert({ type: "error", title: "Gagal", message: e?.message || "Tidak bisa menghapus foto." });
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    });
  };

  const handleShare = async () => {
    if (!items.length) return;
    await Share.share({ message: `Foto sesi (${items.length}):\n${items.map((i) => i.url).join("\n")}` });
    // ponytail: share link teks (signed URL, expire ~1 jam), bukan file asli — cukup buat kirim cepat lewat chat/WA.
  };

  const handleDownloadAll = async () => {
    setBusy(true);
    try {
      let saved = 0;
      for (const item of items) {
        await File.downloadFileAsync(item.url, new Directory(Paths.document));
        saved++;
      }
      showAppAlert({ type: "success", title: "Selesai", message: `${saved} foto tersimpan di folder aplikasi.` });
      // ponytail: simpan ke document directory app (butuh expo-media-library kalau mau
      // langsung masuk galeri device — belum jadi dependency project ini).
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Gagal", message: e?.message || "Tidak bisa mengunduh foto." });
    } finally {
      setBusy(false);
    }
  };

  const thumbSize = (wp("90%") - 10) / 2;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View style={{
          backgroundColor: CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24,
          maxHeight: hp("85%"), paddingTop: 18,
        }}>
          <View style={{
            flexDirection: "row", alignItems: "center", justifyContent: "space-between",
            paddingHorizontal: wp("5%"), marginBottom: 12,
          }}>
            <Text style={{ color: TEXT, fontWeight: "bold", fontSize: 18 }}>
              {mode === "completed" ? "Session Photos" : "Attachments"}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <XMarkIcon size={20} color={TEXT_SUB} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={{ padding: 32, alignItems: "center" }}>
              <ActivityIndicator color={GOLD_LIGHT} />
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ paddingHorizontal: wp("5%"), paddingBottom: 12 }}>
              {items.length === 0 ? (
                <View style={{ alignItems: "center", paddingVertical: 40 }}>
                  <PaperClipIcon size={28} color={TEXT_SUB} />
                  <Text style={{ color: TEXT_SUB, fontSize: 13, marginTop: 10 }}>No Attachments</Text>
                </View>
              ) : (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {items.map((item, i) => (
                    <View key={i} style={{ width: thumbSize, height: thumbSize }}>
                      <TouchableOpacity onPress={() => setViewerIndex(i)} activeOpacity={0.85}>
                        <Image
                          source={{ uri: item.url }}
                          style={{ width: thumbSize, height: thumbSize, borderRadius: 12, backgroundColor: CARD2 }}
                        />
                      </TouchableOpacity>
                      {item.deletable && (
                        <TouchableOpacity
                          onPress={() => handleDelete(item)}
                          style={{
                            position: "absolute", top: 6, right: 6, width: 26, height: 26, borderRadius: 13,
                            backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center",
                          }}
                        >
                          <TrashIcon size={13} color="#EF4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          )}

          <View style={{
            flexDirection: "row", gap: 12, padding: wp("5%"), paddingTop: 8,
            borderTopWidth: 1, borderTopColor: BORDER,
          }}>
            {mode === "active" ? (
              <TouchableOpacity
                onPress={handleUpload} disabled={busy}
                style={{
                  flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center",
                  paddingVertical: 13, borderRadius: 30, backgroundColor: GOLD_LIGHT, opacity: busy ? 0.7 : 1,
                }}
              >
                {busy ? <ActivityIndicator color="#000" size="small" /> : <PlusIcon size={16} color="#000" />}
                <Text style={{ color: "#000", fontWeight: "bold", fontSize: 14 }}>Upload Foto</Text>
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity
                  onPress={handleDownloadAll} disabled={busy || !items.length}
                  style={{
                    flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center",
                    paddingVertical: 13, borderRadius: 30, borderWidth: 1.5, borderColor: GOLD_LIGHT,
                    opacity: !items.length ? 0.5 : 1,
                  }}
                >
                  {busy ? <ActivityIndicator color={GOLD_LIGHT} size="small" /> : <ArrowDownTrayIcon size={15} color={GOLD_LIGHT} />}
                  <Text style={{ color: GOLD_LIGHT, fontWeight: "bold", fontSize: 13 }}>Unduh Semua</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleShare} disabled={!items.length}
                  style={{
                    flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center",
                    paddingVertical: 13, borderRadius: 30, backgroundColor: GOLD_LIGHT, opacity: !items.length ? 0.5 : 1,
                  }}
                >
                  <ShareIcon size={15} color="#000" />
                  <Text style={{ color: "#000", fontWeight: "bold", fontSize: 13 }}>Bagikan</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </View>

      {/* Full-screen viewer — pinch-zoom native ScrollView (iOS reliable; Android
          best-effort, ponytail: pakai lib khusus kalau butuh presisi di Android). */}
      <Modal visible={viewerIndex !== null} transparent animationType="fade" onRequestClose={() => setViewerIndex(null)}>
        <View style={{ flex: 1, backgroundColor: "#000" }}>
          <TouchableOpacity
            onPress={() => setViewerIndex(null)}
            style={{
              position: "absolute", top: hp("6%"), right: 20, zIndex: 10, width: 36, height: 36,
              borderRadius: 18, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center",
            }}
          >
            <XMarkIcon size={18} color="#fff" />
          </TouchableOpacity>
          {viewerIndex !== null && (
            <FlatList
              data={items}
              horizontal pagingEnabled
              initialScrollIndex={viewerIndex}
              getItemLayout={(_, i) => ({ length: SW, offset: SW * i, index: i })}
              keyExtractor={(_, i) => String(i)}
              renderItem={({ item }) => (
                <ScrollView
                  style={{ width: SW }}
                  contentContainerStyle={{ flex: 1, alignItems: "center", justifyContent: "center" }}
                  minimumZoomScale={1} maximumZoomScale={3} centerContent
                >
                  <Image source={{ uri: item.url }} style={{ width: SW, height: SW }} resizeMode="contain" />
                </ScrollView>
              )}
            />
          )}
        </View>
      </Modal>
    </Modal>
  );
}

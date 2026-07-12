import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Alert, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";

import { useCategoriesRealtime, type CategoryGroup } from "@hooks/useCategoriesRealtime";
import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import { useCertificatePreview } from "@hooks/useCertificatePreview";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { useTrainerCertificates } from "@hooks/trainer/useTrainerCertificates";

import { resolveCategoryThumbnail } from "@utils/categories";
import type { TrainerServiceView } from "@components/trainer/specialist/types";

import { getSignedUrl } from "@lib/getBucketUrl";

import TrainerServiceCard from "@components/trainer/specialist/TrainerServiceCard";
import TrainerServiceEmptyState from "@components/trainer/specialist/TrainerServiceEmptyState";
import FloatingAddButton from "@components/trainer/specialist/FloatingAddButton";
import AddServiceModal from "@components/trainer/specialist/AddServiceModal";
import CertificatePreviewModal from "@components/trainer/specialist/CertificatePreviewModal";
import { useTheme } from "@hooks/useTheme";
import { insertTrainerSpecialization } from "@lib/trainer/specializationActions";

const buildServices = (specItems: any[], groups: CategoryGroup[]): TrainerServiceView[] => {
  if (!groups.length) return [];
  if (!specItems?.length) return [];

  return specItems.map((item) => {
    let group: CategoryGroup | undefined;
    let cat: any | undefined;

    for (const g of groups) {
      const found = g.categories.find((c: any) => c.id === item.category_id);
      if (found) {
        group = g;
        cat = found;
        break;
      }
    }

    return {
      id: item.id,
      groupId: group?.id ?? "",
      groupName: group?.name ?? "-",
      categoryId: item.category_id,
      category: cat?.name ?? "-",
      title: cat?.name,
      certificate: item.certificate,
      status: item.status,
      price: item.price ?? null,
    };
  });
};

const SpecializationScreen: React.FC = () => {
  const { colors } = useTheme();
  const certPreview = useCertificatePreview(getSignedUrl, "certificate");

  const { userId: trainerId, loading: loadingAuth } = useAuthUserId();
  const { groups, loading: loadingCategories } = useCategoriesRealtime();
  const { certificates, loading: loadingCert, reload: reloadCerts } = useTrainerCertificates(trainerId);

  const { items: specItems, loading: loadingSpecs, reload: reloadSpecs } = useSpecializationsRealtime(trainerId || undefined);

  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  const loading = loadingAuth || loadingCategories || loadingSpecs || loadingCert;

  const services: TrainerServiceView[] = useMemo(
    () => buildServices(specItems as any[], groups),
    [specItems, groups]
  );

  const requestDeleteService = async (id: string) => {
    try {
      const { error } = await supabase.from("trainer_specializations").update({ status: "pending_delete" }).eq("id", id);
      if (error) {
        logErrorToServer({ error, tag: "spesialist:deleteService(error delete)" });
        Alert.alert("Gagal", "Tidak dapat mengajukan hapus jasa.");
        return;
      }
      reloadSpecs();
      Alert.alert("Permintaan hapus dikirim", "Jasa pelatihan akan dihapus setelah diverifikasi admin.");
    } catch (err) {
      logErrorToServer({ error: err, tag: "spesialist:deleteService(error request delete)" });
      Alert.alert("Error", "Terjadi kesalahan saat mengajukan hapus.");
    }
  };

  const saveService = async (payload: {
    groupId: string;
    categoryId: string;
    categoryName: string;
    certificate: any;
    price: number;
  }) => {
    if (!trainerId) {
      Alert.alert("Error", "Akun trainer tidak ditemukan.");
      return;
    }

    try {
      setSaving(true);

      try {
        await insertTrainerSpecialization({
          trainerId,
          categoryId: payload.categoryId,
          certificate: payload.certificate,
          price: payload.price,
        });
      } catch (error) {
        logErrorToServer({ error, tag: "spesialist:saveService(error save jasa)" });
        Alert.alert("Gagal", "Gagal menyimpan jasa. Coba lagi.");
        return;
      }

      setModalVisible(false);
      reloadSpecs();
      reloadCerts();
    } catch (err) {
      logErrorToServer({ error: err, tag: "spesialist:saveService(error save)" });
      Alert.alert("Error", "Terjadi kesalahan saat menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <LinearGradient
        colors={colors.gradient}
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      >
        <Text className="text-[#E7CA66] text-sm">Memuat kategori, spesialisasi & sertifikat...</Text>
      </LinearGradient>
    );
  }

  return (
    <GradientPage>
      <BackHeader title="Category Trainer" backTo="/trainer/profile" />

      <View className="px-5" style={{ flex: 1, paddingTop: Platform.OS === "ios" ? hp(1) : hp(3) }}>
        <View style={{ marginBottom: hp(2.5), marginTop: hp(1), paddingHorizontal: wp(2) }}>
          <View className="flex-row items-center mb-2">
            <View
              style={{
                width: wp(1.5),
                height: hp(2.3),
                borderRadius: 50,
                backgroundColor: "#E7CA66",
                marginRight: wp(2),
              }}
            />
            <Text
              style={{
                fontSize: wp(2.8),
                color: colors.subtext,
                letterSpacing: 1.2,
                textTransform: "uppercase",
              }}
            >
              Trainer Services
            </Text>
          </View>

          <Text style={{ fontSize: wp(5), color: colors.text, fontWeight: "700", letterSpacing: 0.6 }}>
            Daftar Layananmu
          </Text>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: hp(12), paddingHorizontal: wp(2) }}
        >
          {services.length === 0 ? (
            <TrainerServiceEmptyState />
          ) : (
            services.map((s, idx) => (
              <TrainerServiceCard
                key={s.id}
                item={s}
                index={idx}
                thumbnailUrl={resolveCategoryThumbnail(groups, s.groupId, s.categoryId)}
                onPressPreview={(cert) => certPreview.open(cert)}
                onPressDelete={(id) => requestDeleteService(id)}
              />
            ))
          )}
        </ScrollView>

        <FloatingAddButton onPress={() => setModalVisible(true)} />
      </View>

      <AddServiceModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        groups={groups}
        certificates={certificates}
        saving={saving}
        onSubmit={saveService}
      />

      <CertificatePreviewModal {...certPreview.modalProps} />
    </GradientPage>
  );
};

export default SpecializationScreen;

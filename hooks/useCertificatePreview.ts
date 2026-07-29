import { useMemo, useState } from "react";
import type { TrainerCertificate } from "@hooks/useSpecializationsRealtime";
import { showAppAlert } from "@components/ui/AppAlert";

export type PreviewType = "image" | "pdf" | "file";

const detectType = (url: string, certType?: string): PreviewType => {
  const lowerType = String(certType ?? "").toLowerCase();
  const isImg = /\.(png|jpe?g|webp|gif|bmp|heic)(\?|$)/i.test(url);
  const isPdf = /\.pdf(\?|$)/i.test(url);

  if (lowerType.includes("pdf") || isPdf) return "pdf";
  if (lowerType.includes("image") || isImg) return "image";
  return "file";
};

export function useCertificatePreview(
  getSignedUrl: (path: string, bucket: string) => Promise<string>,
  bucket: string
) {
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [type, setType] = useState<PreviewType>("file");

  const close = () => {
    setVisible(false);
    setLoading(false);
    setUrl(null);
    setType("file");
  };

  const open = async (cert?: TrainerCertificate) => {
    const raw = cert?.url;
    if (!raw) {
      showAppAlert({ type: "info", title: "Tidak ada sertifikat", message: "Sertifikat tidak tersedia." });
      return;
    }

    setVisible(true);
    setLoading(true);

    try {
      const signed = await getSignedUrl(raw, bucket);
      setUrl(signed);
      setType(detectType(signed, (cert as any)?.type));
    } catch (e) {
      close();
      showAppAlert({ type: "error", title: "Error", message: "Gagal memuat sertifikat." });
    } finally {
      setLoading(false);
    }
  };

  const modalProps = useMemo(
    () => ({
      visible,
      loading,
      url,
      type,
      onClose: close,
    }),
    [visible, loading, url, type]
  );

  return { open, close, modalProps };
}

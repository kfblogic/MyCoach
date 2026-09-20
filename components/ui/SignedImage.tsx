// components/ui/SignedImage.tsx
// Gambar dari bucket PRIVAT: meminta signed URL (berlaku 1 jam) lalu menampilkannya.
// Dipakai untuk bucket `training-session-photos` (foto sesi customer tidak boleh terbuka publik).
import React, { useEffect, useState } from "react";
import { Image, type ImageProps } from "react-native";
import { getSignedUrl } from "@lib/getBucketUrl";

type Props = Omit<ImageProps, "source"> & { bucket: string; path: string };

export default function SignedImage({ bucket, path, ...rest }: Props) {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setUri(null);
    getSignedUrl(path, bucket, 3600)
      .then((u) => alive && setUri(u))
      .catch(() => alive && setUri(null));
    return () => {
      alive = false;
    };
  }, [bucket, path]);

  return <Image {...rest} source={uri ? { uri } : undefined} />;
}

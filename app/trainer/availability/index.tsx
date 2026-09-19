// app/trainer/availability/index.tsx
// Set Availability sudah dipindah ke Service Setting (section Availability di
// AddEditServiceModal: hari + jam tersedia per layanan). Route ini dipertahankan
// hanya sebagai redirect supaya deep-link/tautan lama tidak mati.
import { Redirect } from "expo-router";

export default function TrainerAvailabilityRedirect() {
  return <Redirect href="/trainer/specializations" />;
}

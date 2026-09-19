// lib/modalStack.ts
// Daftar <Modal> aplikasi yang sedang terbuka (diisi lib/ScaledModal.tsx). Dipakai AppAlert
// untuk menampilkan popup di dalam modal teratas pada iOS (lihat components/ui/AppAlert.tsx).
import { create } from "zustand";

type ModalStack = {
  ids: string[];
  push: (id: string) => void;
  pop: (id: string) => void;
};

export const useModalStack = create<ModalStack>((set) => ({
  ids: [],
  push: (id) => set((s) => (s.ids.includes(id) ? s : { ids: [...s.ids, id] })),
  pop: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
}));

export const useModalOpen = () => useModalStack((s) => s.ids.length > 0);

import type { TrainerCertificate, ServiceStatus } from "@hooks/useSpecializationsRealtime";

export type TrainerServiceView = {
  id: string;
  groupId: string;
  groupName: string;
  categoryId: string;
  category: string;
  title?: string;
  certificate?: TrainerCertificate;
  status: ServiceStatus;
  price?: number | null;
  isActive: boolean;
  durationMinutes?: number | null;
  bookingTypes?: string[];
};

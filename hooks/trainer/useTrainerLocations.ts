// hooks/useTrainerLocations.ts
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@lib/supabase";
import type { LocationItem } from "@forms/AddressForm";

// Bentuk base yang dipakai ListAddress
export interface AddressBase {
  id: string;
  name: string;
  phone: string;
  address: string;
  isDefault?: boolean;
}

// Bentuk untuk UI (ListAddress)
export interface UiAddress extends AddressBase {
  raw: LocationItem;
}

// mapping dari LocationItem (di DB) -> UiAddress (untuk UI)
const mapToUiSorted = (list: LocationItem[] | null | undefined): UiAddress[] => {
  const arr = (list ?? []).map((loc) => ({
    id: loc.id,
    name: loc.label,
    phone: loc.phone,
    address: loc.address,
    isDefault: !!loc.is_default,
    raw: loc,
  }));

  // default di paling atas
  arr.sort((a, b) => {
    if (a.isDefault === b.isDefault) return 0;
    return a.isDefault ? -1 : 1;
  });

  return arr;
};
export function useTrainerLocations() {
  const [trainerId, setTrainerId] = useState<string | null>(null);
  const [addresses, setAddresses] = useState<UiAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  // suffix instance-id — dipakai bareng di address & updateAddress yang bisa
  // mounted bersamaan saat nav, channel keyed-uid saja masih collide.
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(
    async (tid?: string) => {
      const id = tid || trainerId;
      if (!id) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const { data, error } = await supabase
          .from("trainer")
          .select("locations")
          .eq("id", id)
          .maybeSingle();

        if (error) {
          logErrorToServer({
            error: error,
            tag: "useTrainerLocations:loadTrainerLocations(error trainer locations)"
          })
          return;
        }

        const raw = Array.isArray(data?.locations)
          ? (data!.locations as LocationItem[])
          : [];

        setAddresses(mapToUiSorted(raw));
      } catch (err) {
        logErrorToServer({
          error: err,
          tag: "useTrainerLocations:loadTrainerLocations(error trainer locations exception)"
        })
      } finally {
        setLoading(false);
      }
    },
    [trainerId]
  );

  const persist = useCallback(
    async (next: LocationItem[]) => {
      if (!trainerId) return false;
      setUpdating(true);
      try {
        const { error } = await supabase
          .from("trainer")
          .update({ locations: next })
          .eq("id", trainerId);

        if (error) {
          logErrorToServer({
            error: error,
            tag: "useTrainerLocations:updaterainerLocations(error update trainer locations)"
          })
          return false;
        }

        setAddresses(mapToUiSorted(next));
        return true;
      } catch (err) {
        logErrorToServer({
          error: err,
          tag: "useTrainerLocations:updateTrainerLocations(error update trainer locations exception)"
        })
        return false;
      } finally {
        setUpdating(false);
      }
    },
    [trainerId]
  );

  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error || !user) {
          logErrorToServer({
            error: error,
            tag: "useTrainerLocations:authgetUsers(error auth getUser)"
          })
          setLoading(false);
          return;
        }

        if (!active) return;
        const uid = user.id;
        setTrainerId(uid);

        await load(uid);
        if (!active) return;

        channel = supabase
          .channel(`realtime-trainer-locations-${uid}-${instanceId}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "trainer",
              filter: `id=eq.${uid}`,
            },
            (payload) => {
              const next = (payload.new as any)?.locations;
              if (Array.isArray(next)) {
                setAddresses(mapToUiSorted(next as LocationItem[]));
              }
            }
          )
          .subscribe();
      } catch (err) {
        logErrorToServer({
          error: err,
          tag: "useTrainerLocations:initrainerLocations(error init useTrainerLocations )"
        })
        setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [load]);

  const reload = useCallback(() => {
    if (trainerId) return load(trainerId);
  }, [trainerId, load]);

  const deleteAddress = useCallback(
    async (id: string) => {
      if (!trainerId) return false;

      const current: LocationItem[] = addresses.map((a) => a.raw);
      const next = current.filter((loc) => loc.id !== id);

      return persist(next);
    },
    [trainerId, addresses, persist]
  );

  const setDefaultAddress = useCallback(
    async (id: string) => {
      if (!trainerId) return false;

      const current: LocationItem[] = addresses.map((a) => a.raw);
      let found = false;
      const next = current.map((loc) => {
        if (loc.id === id) {
          found = true;
          return { ...loc, is_default: true };
        }
        return { ...loc, is_default: false };
      });

      if (!found) return false;
      return persist(next);
    },
    [trainerId, addresses, persist]
  );

  return {
    trainerId,
    addresses,
    loading,
    updating,
    reload,
    deleteAddress,
    setDefaultAddress,
  };
}

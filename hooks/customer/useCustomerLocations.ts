import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { supabase } from "@lib/supabase";
// Dipakai di semua cabang error di bawah; sebelumnya tidak pernah di-import.
import { logErrorToServer } from "@lib/errorLogger";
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

export function useCustomerLocations() {
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [addresses, setAddresses] = useState<UiAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(
    async (cid?: string) => {
      const id = cid || customerId;
      if (!id) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const { data, error } = await supabase
          .from("customer")
          .select("locations")
          .eq("id", id)
          .maybeSingle();

        if (error) {
          logErrorToServer({
            error: error,
            tag: "useCustomerLocations: load customer location"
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
          tag: "useCustomerLocations: load customer location exception"
        })
      } finally {
        setLoading(false);
      }
    },
    [customerId]
  );

  const persist = useCallback(
    async (next: LocationItem[]) => {
      if (!customerId) return false;
      setUpdating(true);
      try {
        const { error } = await supabase
          .from("customer")
          .update({ locations: next })
          .eq("id", customerId);

        if (error) {
          logErrorToServer({
            error: error,
            tag: "useCustomerLocations: load customer location persist"
          })
          return false;
        }

        setAddresses(mapToUiSorted(next));
        return true;
      } catch (err) {
        logErrorToServer({
          error: err,
          tag: "useCustomerLocations: update customer location exception"
        })
        return false;
      } finally {
        setUpdating(false);
      }
    },
    [customerId]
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
            tag: "useCustomerLocations: auth user"
          })
          setLoading(false);
          return;
        }

        if (!active) return;
        const uid = user.id;
        setCustomerId(uid);

        await load(uid);
        if (!active) return;

        channel = supabase
          .channel(`realtime-customer-locations-${uid}:${instanceId}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "customer",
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
          tag: "useCustomerLocations: init"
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
    if (customerId) return load(customerId);
  }, [customerId, load]);

  const deleteAddress = useCallback(
    async (id: string) => {
      if (!customerId) return false;

      const current: LocationItem[] = addresses.map((a) => a.raw);
      const next = current.filter((loc) => loc.id !== id);

      return persist(next);
    },
    [customerId, addresses, persist]
  );

  const setDefaultAddress = useCallback(
    async (id: string) => {
      if (!customerId) return false;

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
    [customerId, addresses, persist]
  );

  const defaultAddress = useMemo(
    () => addresses.find((a) => a.isDefault),
    [addresses]
  );

  return {
    customerId,
    addresses,
    defaultAddress,
    loading,
    updating,
    reload,
    deleteAddress,
    setDefaultAddress,
  };
}

// lib/notifications/safeNotifications.ts
//
// ponytail: `import * as Notifications from "expo-notifications"` throws at
// MODULE-EVAL time in Expo Go on Android since SDK 53 (remote push removed) —
// wrapping the call site in a guard is not enough, the throw happens before
// any of our code runs. Fix: never statically import the real module; lazy
// `require()` it behind an Expo Go check (+ try/catch as a safety net), and
// expose no-op fallbacks for every API this app actually calls.
import Constants, { ExecutionEnvironment } from "expo-constants";
import type * as NotificationsType from "expo-notifications";

export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let real: typeof NotificationsType | null = null;
if (!isExpoGo) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    real = require("expo-notifications");
  } catch (e) {
    console.log("[safeNotifications] gagal load expo-notifications:", (e as any)?.message);
  }
}

const noopSubscription = { remove() {} };

export const Notifications = {
  AndroidImportance: real?.AndroidImportance ?? { HIGH: 4 },

  async getPermissionsAsync() {
    if (!real) return { status: "denied" } as any;
    return real.getPermissionsAsync();
  },

  async requestPermissionsAsync() {
    if (!real) return { status: "denied" } as any;
    return real.requestPermissionsAsync();
  },

  async setNotificationChannelAsync(id: string, channel: any) {
    if (!real) return null as any;
    return real.setNotificationChannelAsync(id, channel);
  },

  setNotificationHandler(handler: any) {
    if (!real) return;
    real.setNotificationHandler(handler);
  },

  addNotificationResponseReceivedListener(listener: any) {
    if (!real) return noopSubscription as any;
    return real.addNotificationResponseReceivedListener(listener);
  },

  async scheduleNotificationAsync(request: any) {
    if (!real) return null as any;
    return real.scheduleNotificationAsync(request);
  },

  async getExpoPushTokenAsync(options: any) {
    if (!real) return { data: "" } as any;
    return real.getExpoPushTokenAsync(options);
  },
};

// components/trainer/TrainerTabBar.tsx
import React from "react";
import {
  HomeIcon,
  ChatBubbleOvalLeftIcon,
  CalendarDaysIcon,
  ClipboardDocumentListIcon,
  UserIcon,
} from "react-native-heroicons/solid";
import AppTabBar, { AppTab, TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";

const TABS: AppTab[] = [
  { key: "home", route: "/trainer", Icon: HomeIcon, match: (p) => p === "/trainer" },
  { key: "chat", route: "/trainer/message/TrainerChatList", Icon: ChatBubbleOvalLeftIcon, match: (p) => p === "/trainer/message/TrainerChatList" },
  { key: "calendar", route: "/trainer/calendar", Icon: CalendarDaysIcon, match: (p) => p === "/trainer/calendar" },
  { key: "bookings", route: "/trainer/bookings", Icon: ClipboardDocumentListIcon, match: (p) => p === "/trainer/bookings" },
  { key: "account", route: "/trainer/profile", Icon: UserIcon, match: (p) => p === "/trainer/profile" },
];

export default function TrainerTabBar() {
  return <AppTabBar tabs={TABS} />;
}

export { TAB_BAR_SPACER_HEIGHT };

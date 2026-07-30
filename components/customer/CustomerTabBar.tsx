// components/customer/CustomerTabBar.tsx
import React from "react";
import {
  HomeIcon,
  ChatBubbleOvalLeftIcon,
  ClipboardDocumentListIcon,
  UserIcon,
} from "react-native-heroicons/outline";
import AppTabBar, { AppTab, TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";

// Figma customer draws the tab glyphs as outlines (the trainer mockups use
// solid), so this side deliberately imports from heroicons/outline.
const TABS: AppTab[] = [
  { key: "home", route: "/customer", Icon: HomeIcon, match: (p) => p === "/customer" },
  {
    key: "chat",
    route: "/customer/message/CustomerChatList",
    Icon: ChatBubbleOvalLeftIcon,
    match: (p) => p === "/customer/message/CustomerChatList",
  },
  {
    key: "bookings",
    // TEMPORARY: the real Bookings tab root lands in Fase 3. Until then this
    // points at the existing Activity screen so the tab is never a dead link —
    // same interim pattern the trainer rebuild used. Repoint the route + match
    // to "/customer/bookings" once that screen exists.
    route: "/customer/activity",
    Icon: ClipboardDocumentListIcon,
    match: (p) => p === "/customer/activity" || p === "/customer/bookings",
  },
  { key: "profile", route: "/customer/profile", Icon: UserIcon, match: (p) => p === "/customer/profile" },
];

export default function CustomerTabBar() {
  return <AppTabBar tabs={TABS} />;
}

export { TAB_BAR_SPACER_HEIGHT };

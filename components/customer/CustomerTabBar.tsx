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
  { key: "bookings", route: "/customer/bookings", Icon: ClipboardDocumentListIcon, match: (p) => p === "/customer/bookings" },
  { key: "profile", route: "/customer/profile", Icon: UserIcon, match: (p) => p === "/customer/profile" },
];

export default function CustomerTabBar() {
  return <AppTabBar tabs={TABS} />;
}

export { TAB_BAR_SPACER_HEIGHT };

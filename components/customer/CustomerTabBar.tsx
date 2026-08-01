// components/customer/CustomerTabBar.tsx
import React from "react";
import AppTabBar, { AppTab, TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";
import { svgIcon } from "@lib/icons";
import HomeSvg from "@icons/home.svg";
import ChatSvg from "@icons/chat.svg";
import BookingsSvg from "@icons/bookings.svg";
import UserSvg from "@icons/user.svg";

// Ikon diambil dari aset Figma (assets/icons/*.svg). Glyph di folder itu sudah
// diubah ke `currentColor` saat diproses, jadi bisa diwarnai lewat prop color.
const TABS: AppTab[] = [
  { key: "home", route: "/customer", Icon: svgIcon(HomeSvg), match: (p) => p === "/customer" },
  {
    key: "chat",
    route: "/customer/message/CustomerChatList",
    Icon: svgIcon(ChatSvg),
    match: (p) => p === "/customer/message/CustomerChatList",
  },
  { key: "bookings", route: "/customer/bookings", Icon: svgIcon(BookingsSvg), match: (p) => p === "/customer/bookings" },
  { key: "profile", route: "/customer/profile", Icon: svgIcon(UserSvg), match: (p) => p === "/customer/profile" },
];

export default function CustomerTabBar() {
  return <AppTabBar tabs={TABS} />;
}

export { TAB_BAR_SPACER_HEIGHT };

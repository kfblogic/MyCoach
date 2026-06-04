import React from "react";

import HomeSvg from "@assets/icons/home.svg";
import ChatSvg from "@assets/icons/chat.svg";
import ChartSvg from "@assets/icons/chart.svg";
import ProfileSvg from "@assets/icons/profile.svg";

import {
  AppNavbar,
  type AppNavItem,
} from "@components/ui/AppNavbar";

const CUSTOMER_NAV_ITEMS: AppNavItem[] = [
  {
    key: "home",
    label: "Home",
    route: "/customer/",
    icon: HomeSvg,
    stepText: "Ini adalah halaman utama untuk melihat semua aktivitas.",
    stepOrder: 6,
    stepName: "step-home",
    match: (pathname: string) =>
      pathname === "/customer" || pathname === "/customer/",
  },
  {
    key: "chat",
    label: "Chat",
    route: "/customer/message/CustomerChatList",
    icon: ChatSvg,
    stepText: "Di sini kamu bisa chat dengan trainer.",
    stepOrder: 7,
    stepName: "step-chat",
    match: (pathname: string) =>
      pathname.includes("/customer/message"),
  },
  {
    key: "activity",
    label: "Activity",
    route: "/customer/activity/",
    icon: ChartSvg,
    stepText: "Lihat riwayat latihan dan booking kamu di sini.",
    stepOrder: 8,
    stepName: "step-history",
    match: (pathname: string) =>
      pathname.includes("/customer/activity"),
  },
  {
    key: "profile",
    label: "More",
    route: "/customer/profile/",
    icon: ProfileSvg,
    stepText: "Kelola data diri kamu dan pengaturan akun lewat profil.",
    stepOrder: 9,
    stepName: "step-profile",
    match: (pathname: string) =>
      pathname.includes("/customer/profile"),
  },
];

export function CustomerNavbar(): React.ReactNode {
  return <AppNavbar items={CUSTOMER_NAV_ITEMS} />;
}
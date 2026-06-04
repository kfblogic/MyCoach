import React from "react";

import HomeSvg from "@assets/icons/home.svg";
import ChatSvg from "@assets/icons/chat.svg";
import CalendarSvg from "@assets/icons/calendar-icon.svg";
import ProfileSvg from "@assets/icons/profile.svg";

import {
  AppNavbar,
  type AppNavItem,
} from "@components/ui/AppNavbar";

const TRAINER_NAV_ITEMS: AppNavItem[] = [
  {
    key: "home",
    label: "Home",
    route: "/trainer/",
    icon: HomeSvg,
    stepText: "Ini adalah halaman utama untuk melihat aktivitas trainer.",
    stepOrder: 12,
    stepName: "trainer-nav-home",
    match: (pathname: string) =>
      pathname === "/trainer" || pathname === "/trainer/",
  },
  {
    key: "chat",
    label: "Chat",
    route: "/trainer/message/TrainerChatList",
    icon: ChatSvg,
    stepText: "Di sini kamu bisa chat dengan customer.",
    stepOrder: 13,
    stepName: "trainer-nav-chat",
    match: (pathname: string) =>
      pathname.includes("/trainer/message"),
  },
  {
    key: "schedule",
    label: "Jadwal",
    route: "/trainer/trainercalendar",
    icon: CalendarSvg,
    stepText: "Kelola jadwal dan ketersediaan sesi trainer.",
    stepOrder: 14,
    stepName: "trainer-nav-schedule",
    match: (pathname: string) =>
      pathname.includes("/trainer/trainercalendar") ||
      pathname.includes("/trainer/timetrainer"),
  },
  {
    key: "more",
    label: "More",
    route: "/trainer/profile/",
    icon: ProfileSvg,
    stepText: "Kelola profil, pendapatan, dan pengaturan trainer.",
    stepOrder: 15,
    stepName: "trainer-nav-more",
    match: (pathname: string) =>
      pathname.includes("/trainer/profile") ||
      pathname.includes("/trainer/withdraw") ||
      pathname.includes("/trainer/history"),
  },
];

export function TrainerNavbar(): React.ReactNode {
  return <AppNavbar items={TRAINER_NAV_ITEMS} />;
}
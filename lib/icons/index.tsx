/**
 * Figma UI glyphs that `react-native-heroicons` has no equivalent for.
 *
 * `assets/icons/*` is a processed copy of `assets_Figma/…` where the
 * hardcoded `#0A0A0A` was swapped for `currentColor`. Every export below is
 * wrapped with `svgIcon()` so it takes the same `{size, color}` contract as
 * heroicons — drop-in wherever a heroicon would otherwise go.
 *
 * Anything heroicons already covers (home, search, user, calendar, check,
 * chevrons, trash, pencil, bell, lock, envelope, …) is NOT re-exported here —
 * keep using heroicons for those, same as the trainer side. Exception: `ChatIcon`
 * (paired with `AddIcon`) is exported to visually tell apart a member who
 * already has a conversation vs one who doesn't yet — a single heroicon can't
 * represent both states.
 *
 * Category icons are not here either; they are self-contained badges resolved
 * by name in `lib/icons/categoryIcon.tsx`.
 */
import { getIconFactor } from "@lib/displayScale";
import React from "react";
import type { SvgProps } from "react-native-svg";

import ChatSvg from "@icons/chat.svg";
import AddSvg from "@icons/add.svg";
import LogoutSvg from "@icons/logout.svg";
import EyeglassSvg from "@icons/eyeglass.svg";
import MaskSvg from "@icons/mask.svg";
import SurgeryMaskSvg from "@icons/surgery-mask.svg";
import LightingSvg from "@icons/lighting.svg";
import CertificationSvg from "@icons/certification.svg";
import VerifiedSvg from "@icons/verified.svg";
import VerifiedOutlineSvg from "@icons/verified-outline.svg";
import InstagramSvg from "@icons/instagram.svg";
import TiktokSvg from "@icons/tiktok.svg";
import YoutubeSvg from "@icons/youtube.svg";
import WhatsappSvg from "@icons/whatsapp.svg";

import WalletSvg from "@icons/wallet.svg";
import WalletCheckSvg from "@icons/wallet-check.svg";
import BankSvg from "@icons/bank.svg";
import MembersSvg from "@icons/members-icon.svg";
import BlockTimeSvg from "@icons/block-time.svg";
import PauseBookSvg from "@icons/pause-book.svg";
import VacationSvg from "@icons/vacation.svg";
import MoneyInSvg from "@icons/money-in.svg";
import MoneyOutSvg from "@icons/money-out.svg";
import BookingSvg from "@icons/booking.svg";
import BookingsSvg from "@icons/bookings.svg";
import BookingsCompleteSvg from "@icons/bookings-complete.svg";

import SingleSvg from "@icons/single.svg";
import DoubleSvg from "@icons/double.svg";
import GroupSvg from "@icons/group.svg";
import CorporateSvg from "@icons/corporate.svg";
import SessionMembersSvg from "@icons/session-members.svg";

import AssessmentSvg from "@icons/assesment.svg";
import HealthAssessmentsSvg from "@icons/health-assesments.svg";
import GoalsSvg from "@icons/goals.svg";
import BodyScaleSvg from "@icons/body-scale.svg";
import NutritionSvg from "@icons/nutrition.svg";
import TrainingSvg from "@icons/training.svg";
import NotesSvg from "@icons/notes.svg";
import AttachmentSvg from "@icons/attachment.svg";

import DirectionSvg from "@icons/direction.svg";
import FlagSvg from "@icons/flag.svg";
import PinSvg from "@icons/pin.svg";
import SendSvg from "@icons/send.svg";
import StarSvg from "@icons/star.svg";
import StarOutlineSvg from "@icons/star-outline.svg";
import DoubleCheckSvg from "@icons/double-check.svg";
import MoreSvg from "@icons/more.svg";
import MoreSportsSvg from "@icons/more-sports.svg";

import CrossSvg from "@icons/cross.svg";
import LockSquareSvg from "@icons/lock-square.svg";
import UserSvg from "@icons/user.svg";
import HelpSvg from "@icons/help.svg";
import TodoSvg from "@icons/todo.svg";
import LocationSvg from "@icons/location.svg";
import MailSvg from "@icons/mail.svg";
import CheckSvg from "@icons/check.svg";
import SearchSvg from "@icons/search.svg";
import VideoSvg from "@icons/video.svg";
import UploadSvg from "@icons/upload.svg";
import EditSvg from "@icons/edit.svg";
import TrashSvg from "@icons/trash.svg";
import ChevronDownSvg from "@icons/chevron-down.svg";
import ChevronUpSvg from "@icons/chevron-up.svg";
import ChevronLeftSvg from "@icons/chevron-left.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";
import CameraSvg from "@icons/tabler-icon-camera.svg";

import BackSvg from "@icons/back.svg";
import BackspaceSvg from "@icons/backspace.svg";
import CalendarSvg from "@icons/calendar-1.svg";
import CalendarRangeSvg from "@icons/calendar-2.svg";
import ClockSvg from "@icons/clock.svg";
import NotificationSvg from "@icons/notification.svg";
import AnnouncementSvg from "@icons/announcement.svg";
import HomeSvg from "@icons/home.svg";
import PhotoSvg from "@icons/photo.svg";
import CopySvg from "@icons/copy.svg";
import FlashSvg from "@icons/flash.svg";
import HealthSvg from "@icons/health.svg";
import BodyScanSvg from "@icons/body-scan.svg";
import FinishFlagSvg from "@icons/finish-flag.svg";
import SessionPlanSvg from "@icons/session-plan.svg";
import PackageSessionSvg from "@icons/package-session.svg";
import CoinsSvg from "@icons/coins.svg";
import GiftSvg from "@icons/gift.svg";
import RunSvg from "@icons/run.svg";
import RunningSvg from "@icons/running.svg";
import TreadmillSvg from "@icons/treadmill.svg";
import ProfileCheckSvg from "@icons/profile-check.svg";
import PinCheckSvg from "@icons/pin-check.svg";
import TrainersSvg from "@icons/trainers-icon.svg";
import MaleSvg from "@icons/male.svg";
import FemaleSvg from "@icons/female.svg";
import BookmarkSvg from "@icons/bookmark.svg";
import LanguageSvg from "@icons/language.svg";
import DownloadSvg from "@icons/download.svg";

// Glyph di luar paket Figma, digambar mengikuti gaya paket (viewBox 768,
// stroke currentColor, round cap) — dipakai pemutar gerakan & banner peringatan.
import StartSvg from "@icons/start.svg";
import PauseSvg from "@icons/pause.svg";
import RestartSvg from "@icons/restart.svg";
import WarningSvg from "@icons/warning.svg";

// Glyph tambahan (digambar mengikuti gaya paket Figma) untuk ikon yang tidak ada di paket:
import CheckCircleSvgExtra from "@icons/check-circle.svg";
import XCircleSvgExtra from "@icons/x-circle.svg";
import InfoSvgExtra from "@icons/info.svg";
import EyeSvgExtra from "@icons/eye.svg";
import EyeOffSvgExtra from "@icons/eye-off.svg";
import SettingsSvgExtra from "@icons/settings.svg";
import ThumbUpSvgExtra from "@icons/thumb-up.svg";
import ChartBarSvgExtra from "@icons/chart-bar.svg";
import TrophySvgExtra from "@icons/trophy.svg";
import FireSvgExtra from "@icons/fire.svg";
import PhoneSvgExtra from "@icons/phone.svg";
import SunSvgExtra from "@icons/sun.svg";
import MoonSvgExtra from "@icons/moon.svg";
import HeartSvgExtra from "@icons/heart.svg";

// ── Adapter ───────────────────────────────────────────────────────────────────
// Komponen hasil react-native-svg-transformer menerima width/height, sedangkan
// tab bar & sebagian besar pemakaian di app memakai kontrak {size, color} ala
// heroicons. Adapter ini menyatukan keduanya supaya ikon Figma bisa dipasang di
// tempat yang sebelumnya memakai heroicons tanpa mengubah pemanggilnya.
export function svgIcon(Comp: React.FC<SvgProps>) {
  return function Icon({
    size = 24,
    color,
    style,
  }: {
    size?: number;
    color?: string;
    // heroicons menerima `style`, jadi ikon Figma harus menerimanya juga —
    // tanpa ini setiap pemakaian yang memberi margin/opacity gagal dikompilasi.
    style?: SvgProps["style"];
  }) {
    const px = size * getIconFactor();
    return <Comp width={px} height={px} color={color} style={style} />;
  };
}

export const ChatIcon = svgIcon(ChatSvg);
export const AddIcon = svgIcon(AddSvg);
export const LogoutIcon = svgIcon(LogoutSvg);
export const EyeglassIcon = svgIcon(EyeglassSvg);
export const MaskIcon = svgIcon(MaskSvg);
export const SurgeryMaskIcon = svgIcon(SurgeryMaskSvg);
export const LightingIcon = svgIcon(LightingSvg);
export const CertificationIcon = svgIcon(CertificationSvg);
export const VerifiedIcon = svgIcon(VerifiedSvg);
export const VerifiedOutlineIcon = svgIcon(VerifiedOutlineSvg);
export const InstagramIcon = svgIcon(InstagramSvg);
export const TiktokIcon = svgIcon(TiktokSvg);
export const YoutubeIcon = svgIcon(YoutubeSvg);
export const WhatsappIcon = svgIcon(WhatsappSvg);

export const PointsIcon = svgIcon(WalletSvg);
export const WalletCheckIcon = svgIcon(WalletCheckSvg);
export const BankIcon = svgIcon(BankSvg);
export const MembersIcon = svgIcon(MembersSvg);
export const BlockTimeIcon = svgIcon(BlockTimeSvg);
export const PauseBookIcon = svgIcon(PauseBookSvg);
export const VacationIcon = svgIcon(VacationSvg);
export const MoneyInIcon = svgIcon(MoneyInSvg);
export const MoneyOutIcon = svgIcon(MoneyOutSvg);
export const BookingIcon = svgIcon(BookingSvg);
export const BookingsIcon = svgIcon(BookingsSvg);
export const BookingsCompleteIcon = svgIcon(BookingsCompleteSvg);

export const SingleIcon = svgIcon(SingleSvg);
export const DoubleIcon = svgIcon(DoubleSvg);
export const GroupIcon = svgIcon(GroupSvg);
export const CorporateIcon = svgIcon(CorporateSvg);
export const SessionMembersIcon = svgIcon(SessionMembersSvg);

export const AssessmentIcon = svgIcon(AssessmentSvg);
export const HealthAssessmentsIcon = svgIcon(HealthAssessmentsSvg);
export const GoalsIcon = svgIcon(GoalsSvg);
export const BodyScaleIcon = svgIcon(BodyScaleSvg);
export const NutritionIcon = svgIcon(NutritionSvg);
export const TrainingIcon = svgIcon(TrainingSvg);
export const NotesIcon = svgIcon(NotesSvg);
export const AttachmentIcon = svgIcon(AttachmentSvg);

export const DirectionIcon = svgIcon(DirectionSvg);
export const FlagIcon = svgIcon(FlagSvg);
export const PinIcon = svgIcon(PinSvg);
export const SendIcon = svgIcon(SendSvg);
export const StarIcon = svgIcon(StarSvg);
export const StarOutlineIcon = svgIcon(StarOutlineSvg);
export const DoubleCheckIcon = svgIcon(DoubleCheckSvg);
export const MoreIcon = svgIcon(MoreSvg);
export const MoreSportsIcon = svgIcon(MoreSportsSvg);

export const CrossIcon = svgIcon(CrossSvg);
export const LockSquareIcon = svgIcon(LockSquareSvg);
export const UserFigmaIcon = svgIcon(UserSvg);
export const HelpIcon = svgIcon(HelpSvg);
export const TodoIcon = svgIcon(TodoSvg);
export const LocationIcon = svgIcon(LocationSvg);
export const MailIcon = svgIcon(MailSvg);
export const CheckIcon = svgIcon(CheckSvg);
export const SearchIcon = svgIcon(SearchSvg);
export const VideoIcon = svgIcon(VideoSvg);
export const UploadIcon = svgIcon(UploadSvg);
export const EditIcon = svgIcon(EditSvg);
export const TrashIconFigma = svgIcon(TrashSvg);
export const ChevronDownIcon = svgIcon(ChevronDownSvg);
export const ChevronUpIcon = svgIcon(ChevronUpSvg);
export const ChevronLeftIcon = svgIcon(ChevronLeftSvg);
export const ChevronRightIcon = svgIcon(ChevronRightSvg);
export const CameraIconFigma = svgIcon(CameraSvg);

export const BackIconFigma = svgIcon(BackSvg);
export const BackspaceIcon = svgIcon(BackspaceSvg);
export const CalendarIcon = svgIcon(CalendarSvg);
export const CalendarRangeIcon = svgIcon(CalendarRangeSvg);
export const ClockIcon = svgIcon(ClockSvg);
export const NotificationIcon = svgIcon(NotificationSvg);
export const AnnouncementIcon = svgIcon(AnnouncementSvg);
export const HomeIcon = svgIcon(HomeSvg);
export const PhotoIcon = svgIcon(PhotoSvg);
export const CopyIcon = svgIcon(CopySvg);
export const FlashIcon = svgIcon(FlashSvg);
export const HealthIcon = svgIcon(HealthSvg);
export const BodyScanIcon = svgIcon(BodyScanSvg);
export const FinishFlagIcon = svgIcon(FinishFlagSvg);
export const SessionPlanIcon = svgIcon(SessionPlanSvg);
export const PackageSessionIcon = svgIcon(PackageSessionSvg);
export const CoinsIcon = svgIcon(CoinsSvg);
export const GiftIcon = svgIcon(GiftSvg);
export const RunIcon = svgIcon(RunSvg);
export const RunningIcon = svgIcon(RunningSvg);
export const TreadmillIcon = svgIcon(TreadmillSvg);
export const ProfileCheckIcon = svgIcon(ProfileCheckSvg);
export const PinCheckIcon = svgIcon(PinCheckSvg);
export const TrainersIcon = svgIcon(TrainersSvg);
export const MaleIcon = svgIcon(MaleSvg);
export const FemaleIcon = svgIcon(FemaleSvg);
export const BookmarkIcon = svgIcon(BookmarkSvg);
export const LanguageIcon = svgIcon(LanguageSvg);
export const DownloadIcon = svgIcon(DownloadSvg);

export const PlayIconFigma = svgIcon(StartSvg);
export const PauseIconFigma = svgIcon(PauseSvg);
export const RestartIcon = svgIcon(RestartSvg);
export const WarningIcon = svgIcon(WarningSvg);

export const CheckCircleIcon = svgIcon(CheckCircleSvgExtra);
export const XCircleIcon = svgIcon(XCircleSvgExtra);
export const InfoIcon = svgIcon(InfoSvgExtra);
export const EyeIcon = svgIcon(EyeSvgExtra);
export const EyeOffIcon = svgIcon(EyeOffSvgExtra);
export const SettingsIcon = svgIcon(SettingsSvgExtra);
export const ThumbUpIcon = svgIcon(ThumbUpSvgExtra);
export const ChartBarIcon = svgIcon(ChartBarSvgExtra);
export const TrophyIcon = svgIcon(TrophySvgExtra);
export const FireIcon = svgIcon(FireSvgExtra);
export const PhoneIcon = svgIcon(PhoneSvgExtra);
export const SunIcon = svgIcon(SunSvgExtra);
export const MoonIcon = svgIcon(MoonSvgExtra);
export const HeartIcon = svgIcon(HeartSvgExtra);

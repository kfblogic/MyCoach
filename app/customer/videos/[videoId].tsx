// app/customer/videos/[videoId].tsx — Figma_Customer/Home/Videos Player.png
import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@lib/supabase";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Image,
  Share,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import VideoCard, { formatViews } from "@components/customer/VideoCard";
import { CategoryLoader } from "@ui/CategoryLoader";
import { useCoachVideo } from "@hooks/customer/useCoachVideos";
import { useVideoComments } from "@hooks/customer/useVideoComments";
import { useVideoLikes } from "@hooks/customer/useVideoLikes";
import { getVideoPublicUrl, incrementVideoView, formatVideoDate } from "@lib/trainer/videoActions";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import BackSvg from "@icons/back.svg";
import SendSvg from "@icons/send.svg";
import StarSvg from "@icons/star.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";
import UploadSvg from "@icons/upload.svg";
import HeartSvg from "@icons/heart.svg";

const BackIcon = svgIcon(BackSvg);
const SendIcon = svgIcon(SendSvg);
const StarIcon = svgIcon(StarSvg);
const ChevronRightIcon = svgIcon(ChevronRightSvg);
const ShareIcon = svgIcon(UploadSvg);
const HeartIcon = svgIcon(HeartSvg);

const H_PAD = cw(4.3);

export default function VideoPlayerScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const insets = useSafeAreaInsets();

  const { video, related, loading } = useCoachVideo(videoId);
  const { comments, postComment, sending } = useVideoComments(videoId);
  const { liked, count: likeCount, busy: likeBusy, toggle: toggleLike } = useVideoLikes(videoId);

  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const countedRef = useRef(false);

  const sourceUri = useMemo(() => (video?.video_path ? getVideoPublicUrl(video.video_path) : ""), [video?.video_path]);
  // Kontrol pemutar memakai kontrol native platform (bukan kontrol gambar).
  const [liveViews, setLiveViews] = useState<number | null>(null);
  const player = useVideoPlayer(sourceUri, (p) => {
    p.loop = false;
  });

  useEffect(() => {
    if (!videoId || countedRef.current || !video) return;
    countedRef.current = true;
    // RPC membatasi 1x/user/hari; baca ulang jumlah views supaya tampilan ikut naik.
    void (async () => {
      await incrementVideoView(videoId);
      const { data } = await supabase.from("trainer_videos").select("views").eq("id", videoId).maybeSingle();
      if (typeof data?.views === "number") setLiveViews(data.views);
    })();
  }, [videoId, video]);

  if (loading || !video) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
        <CategoryLoader size={160} label="Memuat video…" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + hp("3%") }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* PLAYER */}
          <View style={{ backgroundColor: "#000", paddingTop: insets.top }}>
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={{ paddingHorizontal: H_PAD, paddingVertical: cw(3) }}
            >
              <BackIcon size={cw(5.5)} color={C.textPrimary} />
            </TouchableOpacity>

            <VideoView
              player={player}
              style={{ width: "100%", aspectRatio: 16 / 9 }}
              contentFit="contain"
              fullscreenOptions={{ enable: true }}
              nativeControls
            />
          </View>

          <View style={{ paddingHorizontal: H_PAD, paddingTop: hp("2%") }}>
            <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(4.2), color: C.textPrimary, lineHeight: cw(6) }}>
              {video.title}
            </Text>

            {video.description ? (
              <TouchableOpacity activeOpacity={0.8} onPress={() => setExpanded((v) => !v)}>
                <Text
                  numberOfLines={expanded ? undefined : 1}
                  style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textSecondary, marginTop: cw(2) }}
                >
                  {video.description}
                </Text>
                <Text
                  style={{
                    fontFamily: F.bodySemiBold,
                    fontSize: cw(3.5),
                    color: C.textPrimary,
                    marginTop: cw(1),
                    textAlign: "right",
                  }}
                >
                  {expanded ? "Show Less" : "Read More"}
                </Text>
              </TouchableOpacity>
            ) : null}

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: cw(2.4),
              }}
            >
              <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>
                {formatViews(liveViews ?? video.views)}   {formatVideoDate(video.created_at)}
              </Text>

              <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2.4) }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={likeBusy}
                  onPress={toggleLike}
                  style={{ flexDirection: "row", alignItems: "center", gap: cw(1.4) }}
                >
                  <HeartIcon size={cw(5.2)} color={liked ? C.error : C.textSecondary} />
                  <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.3), color: liked ? C.error : C.textSecondary }}>
                    {likeCount}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() =>
                    Share.share({
                      message: `${video.title}\n${sourceUri}`,
                    })
                  }
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: cw(1.6),
                    backgroundColor: C.primary,
                    borderRadius: cw(2),
                    paddingHorizontal: cw(3.2),
                    paddingVertical: cw(1.8),
                  }}
                >
                  <ShareIcon size={cw(3.6)} color={C.bg} />
                  <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(3.3), color: C.bg }}>Share</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* KARTU COACH */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push({ pathname: "/customer/trainer/detail", params: { id: video.trainer_id } })}
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: C.surface,
                borderRadius: cw(3.2),
                padding: cw(3.2),
                marginTop: hp("2%"),
              }}
            >
              {video.trainer_avatar_url ? (
                <Image
                  source={{ uri: video.trainer_avatar_url }}
                  style={{ width: cw(11), height: cw(11), borderRadius: cw(5.5) }}
                />
              ) : (
                <View
                  style={{ width: cw(11), height: cw(11), borderRadius: cw(5.5), backgroundColor: C.surfaceAlt }}
                />
              )}
              <View style={{ flex: 1, marginLeft: cw(3) }}>
                <Text numberOfLines={1} style={{ fontFamily: F.bodyMedium, fontSize: cw(3.9), color: C.textPrimary }}>
                  {video.trainer_name}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.2), marginTop: cw(0.8) }}>
                  <StarIcon size={cw(3.2)} color={C.primary} />
                  <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary }}>
                    {video.category_name ?? "Coach"}
                  </Text>
                </View>
              </View>
              <ChevronRightIcon size={cw(4)} color={C.textMuted} />
            </TouchableOpacity>

            {/* KOMENTAR */}
            <View style={{ backgroundColor: C.surface, borderRadius: cw(3.2), padding: cw(3.6), marginTop: hp("2%") }}>
              <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textSecondary }}>
                {comments.length} {comments.length === 1 ? "Comment" : "Comments"}
              </Text>

              {comments.map((comment) => (
                <View key={comment.id} style={{ flexDirection: "row", marginTop: cw(3.4) }}>
                  {comment.author_avatar_url ? (
                    <Image
                      source={{ uri: comment.author_avatar_url }}
                      style={{ width: cw(7.4), height: cw(7.4), borderRadius: cw(3.7) }}
                    />
                  ) : (
                    <View
                      style={{ width: cw(7.4), height: cw(7.4), borderRadius: cw(3.7), backgroundColor: C.surfaceAlt }}
                    />
                  )}
                  <View style={{ flex: 1, marginLeft: cw(2.6) }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                      <Text
                        numberOfLines={1}
                        style={{ flex: 1, fontFamily: F.bodyMedium, fontSize: cw(3.6), color: C.textPrimary }}
                      >
                        {comment.author_name}
                      </Text>
                      <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textMuted, marginLeft: cw(2) }}>
                        {formatVideoDate(comment.created_at)}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontFamily: F.body,
                        fontSize: cw(3.3),
                        color: C.textSecondary,
                        marginTop: cw(0.8),
                        lineHeight: cw(4.8),
                      }}
                    >
                      {comment.body}
                    </Text>
                  </View>
                </View>
              ))}

              <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2.4), marginTop: cw(3.6) }}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Write a comment"
                  placeholderTextColor={C.placeholder}
                  multiline
                  style={{
                    flex: 1,
                    backgroundColor: C.bg,
                    borderRadius: cw(2.6),
                    paddingHorizontal: cw(3.4),
                    paddingVertical: cw(3),
                    fontFamily: F.body,
                    fontSize: cw(3.5),
                    color: C.textPrimary,
                    maxHeight: hp("14%"),
                  }}
                />
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={sending || !draft.trim()}
                  onPress={async () => {
                    const ok = await postComment(draft);
                    if (ok) setDraft("");
                  }}
                  style={{
                    width: cw(11),
                    height: cw(11),
                    borderRadius: cw(2.6),
                    backgroundColor: draft.trim() ? C.primary : C.surfaceAlt,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <SendIcon size={cw(5)} color={draft.trim() ? C.bg : C.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            {/* RELATED */}
            {related.length > 0 ? (
              <>
                <Text
                  style={{
                    fontFamily: F.bodySemiBold,
                    fontSize: cw(4.3),
                    color: C.textPrimary,
                    marginTop: hp("2.6%"),
                    marginBottom: hp("1.4%"),
                  }}
                >
                  Related Videos
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(3.2) }}>
                  {related.map((item) => (
                    <VideoCard key={item.id} video={item} width={`${(100 - 4) / 2}%`} />
                  ))}
                </View>
              </>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

import React, { useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../../src/theme/tokens';
import { CommandHeader } from '../../src/components/CommandHeader';
import { skiLabel, useAppState } from '../../src/context/AppStateContext';
import { FEATURES } from '../../src/config/features';
import { BoardThread, ClubPost } from '../../src/lib/communityData';
import { BRAND_IMAGES, CHAMPIONSHIP_YEARS } from '../../src/lib/storeCatalog';
import { emailShop, handOffMessage } from '../../src/lib/sendToShop';

const BANNER_MAP = {
  ramgeet: BRAND_IMAGES.raceRamgeet116Spray,
  action: BRAND_IMAGES.raceCaldwell193,
  holeshot: BRAND_IMAGES.raceHoleshot3Wide,
  flag: BRAND_IMAGES.raceFlag114,
} as const;

const COMPOSER_BACKDROPS: Array<{ key: 'ramgeet' | 'action' | 'holeshot' | 'flag'; label: string }> = [
  { key: 'action', label: 'Offshore' },
  { key: 'ramgeet', label: 'Race Glass' },
  { key: 'holeshot', label: 'Holeshot' },
  { key: 'flag', label: 'Checkered' },
];

function getRacePlate(handle: string, name: string): string {
  const digits = handle.match(/\d{2,3}/)?.[0];
  if (digits) return `#${digits}`;
  const clean = name.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return clean.slice(0, 2) || 'DS';
}

const POST_CATEGORIES: Array<'All' | ClubPost['category']> = [
  'All',
  'Speed Brag',
  'Build Pic',
  'Video Clip',
  'Tech Tip',
];

const BOARD_TOPICS: Array<'All' | BoardThread['topic']> = [
  'All',
  'Top Speed Brags',
  'SVHO Builds',
  'Sea-Doo 325 Tech',
  'Lake Meetups',
];

/**
 * The Rider Club stays read-only until posts live on a server with moderation
 * (see src/config/features.ts). Until then riders get their own GPS runs, the shop's race
 * heritage, and real ways to reach the shop.
 */
export default function ClubTabScreen() {
  return FEATURES.clubPosting ? <ClubCommunityScreen /> : <ClubHubScreen />;
}

function ClubHubScreen() {
  const router = useRouter();
  const { gpsRuns, showToast } = useAppState();
  const myRuns = useMemo(
    () =>
      gpsRuns
        .filter((r) => r.verifiedGps === true)
        .sort((a, b) => b.peakMph - a.peakMph)
        .slice(0, 5),
    [gpsRuns]
  );

  const handleEmailShop = async () => {
    const result = await emailShop('Rider Club', '');
    if (result !== 'email') showToast(handOffMessage(result), result === 'failed' ? 'error' : 'info');
  };

  return (
    <SafeAreaView style={styles.safeTop} edges={['top']}>
      <CommandHeader title="Rider Club" subtitle="Your Runs · Race Heritage · The Shop" />
      <View style={styles.canvas}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={hub.card}>
            <Text style={hub.eyebrow}>MY TOP GPS RUNS</Text>
            {myRuns.length === 0 ? (
              <>
                <Text style={hub.title}>No GPS runs yet</Text>
                <Text style={hub.body}>
                  Record a top-speed run with your phone&apos;s GPS. Your best runs show up here,
                  and you can turn any of them into a Speed Card to share.
                </Text>
              </>
            ) : (
              myRuns.map((run, idx) => (
                <View key={run.id} style={hub.runRow}>
                  <Text style={hub.runRank}>{idx + 1}</Text>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={hub.runMph}>{run.peakMph.toFixed(1)} MPH</Text>
                    <Text style={hub.runMeta} numberOfLines={1}>
                      {[
                        run.skiName,
                        run.zeroTo60Sec !== null ? `0–60 ${run.zeroTo60Sec}s` : '',
                        run.timestamp,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                </View>
              ))
            )}
            <Pressable onPress={() => router.push('/(tabs)/gps')} style={hub.primaryBtn}>
              <Ionicons name="speedometer-outline" size={16} color={COLORS.white} />
              <Text style={hub.primaryBtnTxt}>
                {myRuns.length === 0 ? 'Record a GPS Run' : 'Open GPS & Speed Cards'}
              </Text>
            </Pressable>
          </View>

          <Pressable onPress={() => router.push('/winners-circle')} style={hub.card}>
            <Text style={hub.eyebrow}>DEAN&apos;S TEAM RACE HERITAGE</Text>
            <Text style={hub.title}>Winner&apos;s Circle</Text>
            <Text style={hub.body}>
              Pro Stock world titles in {CHAMPIONSHIP_YEARS.join(', ')}, built out of the Winter
              Park shop.
            </Text>
            <Text style={hub.link}>See the race history →</Text>
          </Pressable>

          <View style={hub.card}>
            <Text style={hub.eyebrow}>RIDER POSTS</Text>
            <Text style={hub.title}>Coming to the app</Text>
            <Text style={hub.body}>
              Rider posts and the message board will open once the shop can host and moderate
              them. Until then, share your Speed Cards and tag the shop, or follow along here:
            </Text>
            <View style={hub.btnRow}>
              <Pressable
                onPress={() =>
                  WebBrowser.openBrowserAsync('https://www.instagram.com/deanstrongcc').catch(() => {})
                }
                style={hub.outlineBtn}
                accessibilityRole="link"
              >
                <Ionicons name="logo-instagram" size={16} color={COLORS.navy} />
                <Text style={hub.outlineBtnTxt}>Instagram</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  WebBrowser.openBrowserAsync('https://www.facebook.com/deanstrongcc').catch(() => {})
                }
                style={hub.outlineBtn}
                accessibilityRole="link"
              >
                <Ionicons name="logo-facebook" size={16} color={COLORS.navy} />
                <Text style={hub.outlineBtnTxt}>Facebook</Text>
              </Pressable>
            </View>
          </View>

          <View style={hub.card}>
            <Text style={hub.eyebrow}>TALK TO THE SHOP</Text>
            <Text style={hub.body}>
              Build questions, race setups and ECU tunes: call or text {SHOP_CONFIG.phoneDisplay}{' '}
              or email the Winter Park team.
            </Text>
            <View style={hub.btnRow}>
              <Pressable
                onPress={() => Linking.openURL(SHOP_CONFIG.phoneTel).catch(() => {})}
                style={hub.outlineBtn}
              >
                <Ionicons name="call-outline" size={16} color={COLORS.navy} />
                <Text style={hub.outlineBtnTxt}>Call</Text>
              </Pressable>
              <Pressable onPress={handleEmailShop} style={hub.outlineBtn}>
                <Ionicons name="mail-outline" size={16} color={COLORS.navy} />
                <Text style={hub.outlineBtnTxt}>Email</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function ClubCommunityScreen() {
  const router = useRouter();
  const {
    activeSki,
    activeEcuCode,
    gpsRuns,
    riderProfile,
    clubPosts,
    addClubPost,
    toggleLikePost,
    addCommentToPost,
    boardThreads,
    addBoardThread,
    addBoardReply,
    showToast,
    hiddenPostIds,
    blockedHandles,
    clubRulesAccepted,
    acceptClubRules,
    reportClubPost,
    hideClubPost,
    deleteClubPost,
    blockRider,
    requestAccountSection,
  } = useAppState();

  // Community safety: post action sheet + first-post club rules gate
  const [actionPost, setActionPost] = useState<ClubPost | null>(null);
  const [rulesOpenFor, setRulesOpenFor] = useState<'post' | 'topic' | null>(null);

  const openComposer = (kind: 'post' | 'topic') => {
    if (!clubRulesAccepted) {
      setRulesOpenFor(kind);
      return;
    }
    if (kind === 'post') setPostModalOpen(true);
    else setTopicModalOpen(true);
  };

  const [section, setSection] = useState<'feed' | 'board'>('feed');
  const [feedFilter, setFeedFilter] = useState<'All' | ClubPost['category']>('All');
  const [boardFilter, setBoardFilter] = useState<'All' | BoardThread['topic']>('All');

  // Expanded comments / thread replies
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [openThreadId, setOpenThreadId] = useState<string | null>(boardThreads[0]?.id ?? null);
  const [replyDraft, setReplyDraft] = useState('');

  // Profile modal for any rider clicked in feed
  const [viewingRider, setViewingRider] = useState<{
    name: string;
    handle: string;
    badge: string;
    homeLake: string;
    ski: string;
  } | null>(null);

  // Composer modals
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [newCategory, setNewCategory] = useState<ClubPost['category']>('Speed Brag');
  const [newCaption, setNewCaption] = useState('');
  const [newPhotoUri, setNewPhotoUri] = useState<string | null>(null);
  const [newBannerKey, setNewBannerKey] = useState<'ramgeet' | 'action' | 'holeshot' | 'flag'>('action');
  const [attachGps, setAttachGps] = useState(true);

  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [newTopicCat, setNewTopicCat] = useState<BoardThread['topic']>('Top Speed Brags');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicBody, setNewTopicBody] = useState('');

  const latestRun = gpsRuns[0];

  const visiblePosts = useMemo(
    () =>
      clubPosts.filter(
        (p) => !hiddenPostIds.includes(p.id) && !blockedHandles.includes(p.authorHandle)
      ),
    [clubPosts, hiddenPostIds, blockedHandles]
  );

  const filteredPosts = useMemo(() => {
    if (feedFilter === 'All') return visiblePosts;
    return visiblePosts.filter((p) => p.category === feedFilter);
  }, [visiblePosts, feedFilter]);

  const filteredThreads = useMemo(() => {
    if (boardFilter === 'All') return boardThreads;
    return boardThreads.filter((t) => t.topic === boardFilter);
  }, [boardThreads, boardFilter]);

  const riderModalPosts = useMemo(() => {
    if (!viewingRider) return [];
    return visiblePosts.filter((p) => p.authorHandle === viewingRider.handle);
  }, [visiblePosts, viewingRider]);

  const handlePickPostPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setNewPhotoUri(res.assets[0].uri);
      }
    } catch {
      showToast('Pick a bundled race photo or upload from mobile library');
    }
  };

  const handlePublishPost = () => {
    const clean = newCaption.trim();
    if (!clean) return;
    addClubPost({
      authorName: riderProfile.displayName,
      authorHandle: riderProfile.handle,
      authorBadge: riderProfile.badge,
      homeLake: riderProfile.homeLake,
      skiModel: skiLabel(activeSki),
      category: newCategory,
      caption: clean,
      photoUri: newPhotoUri || undefined,
      bannerKey: newBannerKey,
      mediaType:
        newCategory === 'Video Clip'
          ? 'video'
          : attachGps && latestRun
            ? 'speed-card'
            : 'photo',
      gpsBadge:
        attachGps && latestRun
          ? {
              peakMph: latestRun.peakMph,
              zeroTo60Sec: latestRun.zeroTo60Sec,
              setupSummary: activeSki
                ? activeSki.mods.slice(0, 3).join(' · ') || activeSki.ecuStage
                : '',
              ecuCode: activeEcuCode || undefined,
            }
          : undefined,
    });
    setNewCaption('');
    setNewPhotoUri(null);
    setPostModalOpen(false);
  };

  const handlePublishTopic = () => {
    if (!newTopicTitle.trim() || !newTopicBody.trim()) return;
    addBoardThread({
      topic: newTopicCat,
      title: newTopicTitle.trim(),
      author: riderProfile.displayName,
      authorBadge: riderProfile.badge,
      body: newTopicBody.trim(),
    });
    setNewTopicTitle('');
    setNewTopicBody('');
    setTopicModalOpen(false);
  };

  const handleSharePost = async (post: ClubPost) => {
    const text = `${post.authorName} (${post.authorHandle}) on Dean Strong Rider Club: ${post.caption}${post.gpsBadge ? ` (${post.gpsBadge.peakMph.toFixed(1)} MPH by phone GPS)` : ''} #DeanStrong`;
    try {
      await Share.share({ message: text });
    } catch {
      showToast('Copied post link for sharing');
    }
  };

  return (
    <SafeAreaView style={styles.safeTop} edges={['top']}>
      <CommandHeader
        title="Rider Club"
        subtitle="Profiles · Speed Brags · Message Board"
      />

      <View style={styles.canvas}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* My Rider Profile Summary Strip */}
          <Pressable
            onPress={() => {
              requestAccountSection('profile');
              router.push('/(tabs)/account');
            }}
            style={({ pressed }) => [styles.myProfileCard, pressed && styles.pressed]}
          >
            <View style={styles.myAvatar}>
              <Text style={styles.myAvatarPlate}>
                {getRacePlate(riderProfile.handle, riderProfile.displayName)}
              </Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.myNameRow}>
                <Text style={styles.myName} numberOfLines={1}>
                  {riderProfile.displayName}
                </Text>
                {activeEcuCode ? (
                  <View style={styles.ecuMiniPill}>
                    <Text style={styles.ecuMiniText}>ECU #{activeEcuCode}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.myMeta} numberOfLines={1}>
                {riderProfile.handle} · {riderProfile.homeLake}
              </Text>
            </View>
            <View style={styles.myMphBox}>
              <Text style={styles.myMphVal}>{riderProfile.verifiedPeakMph.toFixed(1)}</Text>
              <Text style={styles.myMphLbl}>BEST MPH</Text>
            </View>
          </Pressable>

          {/* Feed vs Message Board Switcher + Compose CTA */}
          <View style={styles.topControlsRow}>
            <View style={styles.segWrap}>
              <Pressable
                onPress={() => setSection('feed')}
                style={[styles.segBtn, section === 'feed' && styles.segBtnActive]}
              >
                <Ionicons
                  name="flame-outline"
                  size={15}
                  color={section === 'feed' ? COLORS.white : COLORS.inkSoft}
                />
                <Text style={[styles.segTxt, section === 'feed' && styles.segTxtActive]}>
                  Lake Feed
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSection('board')}
                style={[styles.segBtn, section === 'board' && styles.segBtnActive]}
              >
                <Ionicons
                  name="chatbubbles-outline"
                  size={15}
                  color={section === 'board' ? COLORS.white : COLORS.inkSoft}
                />
                <Text style={[styles.segTxt, section === 'board' && styles.segTxtActive]}>
                  Forum Board
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => openComposer(section === 'feed' ? 'post' : 'topic')}
              style={({ pressed }) => [styles.composeBtn, pressed && styles.pressed]}
            >
              <Ionicons name="add" size={17} color={COLORS.white} />
              <Text style={styles.composeBtnText}>
                {section === 'feed' ? 'Post' : 'Topic'}
              </Text>
            </Pressable>
          </View>

          {section === 'feed' ? (
            <>
              {/* Feed Category Pills */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {POST_CATEGORIES.map((cat) => {
                  const active = feedFilter === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setFeedFilter(cat)}
                      style={[styles.filterPill, active && styles.filterPillActive]}
                    >
                      <Text style={[styles.filterTxt, active && styles.filterTxtActive]}>
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Social Feed Posts */}
              <View style={styles.feedList}>
                {filteredPosts.length === 0 ? (
                  <View style={styles.emptyFeed}>
                    <Ionicons name="images-outline" size={30} color={COLORS.muted} />
                    <Text style={styles.emptyFeedTitle}>No {feedFilter === 'All' ? '' : feedFilter + ' '}posts yet</Text>
                    <Text style={styles.emptyFeedSub}>Be the first — share a GPS run, build pic or lake clip.</Text>
                    <Pressable onPress={() => openComposer('post')} style={styles.composeBtn}>
                      <Ionicons name="add" size={16} color={COLORS.white} />
                      <Text style={styles.composeBtnText}>Create Post</Text>
                    </Pressable>
                  </View>
                ) : null}
                {filteredPosts.map((post) => {
                  const imgSrc = post.photoUri
                    ? { uri: post.photoUri }
                    : BANNER_MAP[post.bannerKey || 'ramgeet'];
                  const commentsExpanded = openCommentsId === post.id;
                  const plate = getRacePlate(post.authorHandle, post.authorName);

                  return (
                    <View key={post.id} style={styles.postCard}>
                      {/* Author Header (Tap for Rider Profile) */}
                      <Pressable
                        onPress={() =>
                          setViewingRider({
                            name: post.authorName,
                            handle: post.authorHandle,
                            badge: post.authorBadge,
                            homeLake: post.homeLake,
                            ski: post.skiModel,
                          })
                        }
                        style={styles.postHeader}
                      >
                        <View style={styles.postAvatar}>
                          <Text style={styles.postAvatarText}>{plate}</Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={styles.postAuthorLine}>
                            <Text style={styles.postAuthor}>{post.authorName}</Text>
                            <View style={styles.badgePill}>
                              <Text style={styles.badgePillTxt}>{post.authorBadge}</Text>
                            </View>
                          </View>
                          <Text style={styles.postMeta} numberOfLines={2}>
                            {post.skiModel} · {post.homeLake} · {post.timestamp}
                          </Text>
                        </View>
                        <View style={styles.catTag}>
                          <Text style={styles.catTagTxt}>{post.category}</Text>
                        </View>
                      </Pressable>

                      {/* Media Frame (Photo / Speed Card / Video Clip) */}
                      <View style={styles.mediaBox}>
                        <Image source={imgSrc} style={styles.mediaImg} resizeMode="cover" />
                        {post.mediaType === 'video' ? (
                          <View style={styles.videoOverlay}>
                            <View style={styles.playCircle}>
                              <Ionicons name="play" size={24} color={COLORS.white} />
                            </View>
                            <View style={styles.videoChip}>
                              <Text style={styles.videoChipTxt}>VIDEO CLIP · 0:24</Text>
                            </View>
                          </View>
                        ) : null}

                        {post.gpsBadge ? (
                          <View style={styles.gpsOverlayBar}>
                            <View style={styles.gpsLeft}>
                              <Text style={styles.gpsMph}>
                                {post.gpsBadge.peakMph.toFixed(1)} MPH
                              </Text>
                              {post.gpsBadge.zeroTo60Sec !== null ? (
                                <Text style={styles.gpsSplit}>
                                  0–60: {post.gpsBadge.zeroTo60Sec}s
                                </Text>
                              ) : null}
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.gpsSetup} numberOfLines={2}>
                                {post.gpsBadge.setupSummary}
                              </Text>
                              {post.gpsBadge.ecuCode ? (
                                <Text style={styles.gpsEcu}>
                                  Dean Strong ECU #{post.gpsBadge.ecuCode}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                        ) : null}
                      </View>

                      {/* Caption */}
                      <Text style={styles.postCaption}>{post.caption}</Text>

                      {/* Action Row */}
                      <View style={styles.postActions}>
                        <Pressable
                          onPress={() => toggleLikePost(post.id)}
                          style={styles.actionBtn}
                        >
                          <Ionicons
                            name={post.likedByMe ? 'heart' : 'heart-outline'}
                            size={18}
                            color={post.likedByMe ? COLORS.red : COLORS.inkSoft}
                          />
                          <Text
                            style={[
                              styles.actionTxt,
                              post.likedByMe && { color: COLORS.red },
                            ]}
                          >
                            {post.likes}
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() =>
                            setOpenCommentsId((prev) => (prev === post.id ? null : post.id))
                          }
                          style={styles.actionBtn}
                        >
                          <Ionicons name="chatbubble-outline" size={17} color={COLORS.inkSoft} />
                          <Text style={styles.actionTxt}>
                            {post.comments.length}{' '}
                            {post.comments.length === 1 ? 'Comment' : 'Comments'}
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleSharePost(post)}
                          style={styles.actionBtn}
                        >
                          <Ionicons name="share-social-outline" size={17} color={COLORS.inkSoft} />
                          <Text style={styles.actionTxt}>Share</Text>
                        </Pressable>

                        <Pressable
                          onPress={() => setActionPost(post)}
                          style={[styles.actionBtn, { marginLeft: 'auto' }]}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel="More options: report, block or delete"
                        >
                          <Ionicons name="ellipsis-horizontal" size={18} color={COLORS.inkSoft} />
                        </Pressable>
                      </View>

                      {/* Expandable Comments */}
                      {commentsExpanded ? (
                        <View style={styles.commentsBox}>
                          {post.comments.length === 0 ? (
                            <Text style={styles.noComments}>
                              Be the first to drop a comment on this run!
                            </Text>
                          ) : (
                            post.comments.map((c) => (
                              <View key={c.id} style={styles.commentRow}>
                                <Text style={styles.commentAuthor}>
                                  {c.author}{' '}
                                  <Text style={styles.commentTime}>· {c.timestamp}</Text>
                                </Text>
                                <Text style={styles.commentText}>{c.text}</Text>
                              </View>
                            ))
                          )}
                          <View style={styles.commentInputRow}>
                            <TextInput
                              value={commentDraft}
                              onChangeText={setCommentDraft}
                              placeholder="Write a comment…"
                              placeholderTextColor={COLORS.muted}
                              style={styles.commentInput}
                              returnKeyType="send"
                              onSubmitEditing={() => {
                                if (commentDraft.trim()) {
                                  addCommentToPost(post.id, commentDraft);
                                  setCommentDraft('');
                                }
                              }}
                            />
                            <Pressable
                              onPress={() => {
                                if (commentDraft.trim()) {
                                  addCommentToPost(post.id, commentDraft);
                                  setCommentDraft('');
                                }
                              }}
                              style={styles.sendMiniBtn}
                              accessibilityLabel="Send comment"
                            >
                              <Ionicons name="send" size={14} color={COLORS.white} />
                            </Pressable>
                          </View>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              {/* Message Board Topic Filter Pills */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {BOARD_TOPICS.map((tp) => {
                  const active = boardFilter === tp;
                  return (
                    <Pressable
                      key={tp}
                      onPress={() => setBoardFilter(tp)}
                      style={[styles.filterPill, active && styles.filterPillActive]}
                    >
                      <Text style={[styles.filterTxt, active && styles.filterTxtActive]}>
                        {tp}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Message Board Threads */}
              <View style={styles.feedList}>
                {filteredThreads.map((th) => {
                  const open = openThreadId === th.id;
                  return (
                    <View key={th.id} style={styles.threadCard}>
                      <Pressable
                        onPress={() => setOpenThreadId((prev) => (prev === th.id ? null : th.id))}
                        style={{ gap: 5 }}
                      >
                        <View style={styles.threadTop}>
                          <View style={styles.topicBadge}>
                            <Text style={styles.topicBadgeTxt}>{th.topic}</Text>
                          </View>
                          <Text style={styles.threadTime}>{th.timestamp}</Text>
                        </View>
                        <Text style={styles.threadTitle}>{th.title}</Text>
                        <Text style={styles.threadAuthor}>
                          {th.author} · {th.authorBadge}
                        </Text>
                        <Text style={styles.threadBody}>{th.body}</Text>
                        <View style={styles.threadFoot}>
                          <Ionicons name="chatbox-ellipses-outline" size={14} color={COLORS.navy} />
                          <Text style={styles.threadRepliesCount}>
                            {th.replies.length} {th.replies.length === 1 ? 'Reply' : 'Replies'} ·{' '}
                            {open ? 'Hide' : 'Join Discussion'}
                          </Text>
                        </View>
                      </Pressable>

                      {open ? (
                        <View style={styles.commentsBox}>
                          {th.replies.length === 0 ? (
                            <Text style={styles.noComments}>No replies yet — kick it off!</Text>
                          ) : (
                            th.replies.map((r) => (
                              <View key={r.id} style={styles.commentRow}>
                                <Text style={styles.commentAuthor}>
                                  {r.author}{' '}
                                  <Text style={styles.commentTime}>· {r.timestamp}</Text>
                                </Text>
                                <Text style={styles.commentText}>{r.text}</Text>
                              </View>
                            ))
                          )}
                          <View style={styles.commentInputRow}>
                            <TextInput
                              value={replyDraft}
                              onChangeText={setReplyDraft}
                              placeholder="Reply to thread…"
                              placeholderTextColor={COLORS.muted}
                              style={styles.commentInput}
                              returnKeyType="send"
                              onSubmitEditing={() => {
                                if (replyDraft.trim()) {
                                  addBoardReply(th.id, replyDraft);
                                  setReplyDraft('');
                                }
                              }}
                            />
                            <Pressable
                              onPress={() => {
                                if (replyDraft.trim()) {
                                  addBoardReply(th.id, replyDraft);
                                  setReplyDraft('');
                                }
                              }}
                              style={styles.sendMiniBtn}
                              accessibilityLabel="Send reply"
                            >
                              <Ionicons name="send" size={14} color={COLORS.white} />
                            </Pressable>
                          </View>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>
      </View>

      {/* New Club Post Modal */}
      <Modal
        visible={postModalOpen}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'slide'}
        onRequestClose={() => setPostModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Post to Rider Club</Text>
              <Pressable
                onPress={() => setPostModalOpen(false)}
                hitSlop={4}
                style={styles.modalCloseBtn}
                accessibilityLabel="Close composer"
              >
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </Pressable>
            </View>

            {/* 2x2 Category Grid */}
            <View style={styles.catGrid}>
              {(['Speed Brag', 'Build Pic', 'Video Clip', 'Tech Tip'] as const).map((c) => {
                const active = newCategory === c;
                return (
                  <Pressable
                    key={c}
                    onPress={() => setNewCategory(c)}
                    style={[styles.catGridPill, active && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterTxt, active && styles.filterTxtActive]}>
                      {c}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Thumbnail Race Photo Picker + Device Library Upload */}
            <View style={styles.mediaPickRow}>
              <Pressable onPress={handlePickPostPhoto} style={styles.uploadPicBtn}>
                <Ionicons name="camera-outline" size={15} color={COLORS.white} />
                <Text style={styles.uploadPicTxt}>
                  {newPhotoUri ? 'Change Ski Photo' : 'Upload Photo / Cover'}
                </Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbRow}
            >
              {COMPOSER_BACKDROPS.map((item) => {
                const chosen = !newPhotoUri && newBannerKey === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => {
                      setNewPhotoUri(null);
                      setNewBannerKey(item.key);
                    }}
                    style={[styles.thumbCard, chosen && styles.thumbCardActive]}
                  >
                    <Image source={BANNER_MAP[item.key]} style={styles.thumbImg} resizeMode="cover" />
                    <Text style={[styles.thumbTxt, chosen && { color: COLORS.navy }]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <TextInput
              value={newCaption}
              onChangeText={setNewCaption}
              placeholder="Share your GPS run, setup mods, or lake report…"
              placeholderTextColor={COLORS.muted}
              multiline
              style={[styles.modalInput, { minHeight: 78, textAlignVertical: 'top' }]}
            />

            {latestRun ? (
              <View style={styles.attachGpsRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.attachTitle}>
                    Attach Latest GPS Badge ({latestRun.peakMph.toFixed(1)} MPH)
                  </Text>
                  <Text style={styles.attachSub}>
                    Includes your {skiLabel(activeSki) || 'ski'} setup
                    {activeEcuCode ? ` and ECU #${activeEcuCode}` : ''}
                  </Text>
                </View>
                <Switch
                  value={attachGps}
                  onValueChange={setAttachGps}
                  trackColor={{ false: COLORS.borderStrong, true: COLORS.greenSoft }}
                  thumbColor={attachGps ? COLORS.green : COLORS.inkSoft}
                />
              </View>
            ) : null}

            <Pressable
              onPress={handlePublishPost}
              disabled={!newCaption.trim()}
              style={[styles.publishBtn, !newCaption.trim() && styles.disabledBtn]}
            >
              <Text style={styles.publishBtnTxt}>Publish to Lake Feed</Text>
            </Pressable>
            {!newCaption.trim() ? (
              <Text style={styles.disabledHint}>Add a short caption above to enable posting.</Text>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* New Message Board Topic Modal */}
      <Modal
        visible={topicModalOpen}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'slide'}
        onRequestClose={() => setTopicModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Start Message Board Topic</Text>
              <Pressable
                onPress={() => setTopicModalOpen(false)}
                hitSlop={4}
                style={styles.modalCloseBtn}
                accessibilityLabel="Close topic composer"
              >
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </Pressable>
            </View>

            <View style={styles.catGrid}>
              {(
                ['Top Speed Brags', 'SVHO Builds', 'Sea-Doo 325 Tech', 'Lake Meetups'] as const
              ).map((tp) => {
                const active = newTopicCat === tp;
                return (
                  <Pressable
                    key={tp}
                    onPress={() => setNewTopicCat(tp)}
                    style={[styles.catGridPill, active && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterTxt, active && styles.filterTxtActive]}>
                      {tp}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={newTopicTitle}
              onChangeText={setNewTopicTitle}
              placeholder="Topic title (e.g. Best 13/18 prop setup for GP1800R?)"
              placeholderTextColor={COLORS.muted}
              style={styles.modalInput}
            />

            <TextInput
              value={newTopicBody}
              onChangeText={setNewTopicBody}
              placeholder="Share details, ECU 4-digit code, or meetup time…"
              placeholderTextColor={COLORS.muted}
              multiline
              style={[styles.modalInput, { minHeight: 82, textAlignVertical: 'top' }]}
            />

            <Pressable
              onPress={handlePublishTopic}
              disabled={!newTopicTitle.trim() || !newTopicBody.trim()}
              style={[
                styles.publishBtn,
                (!newTopicTitle.trim() || !newTopicBody.trim()) && styles.disabledBtn,
              ]}
            >
              <Text style={styles.publishBtnTxt}>Post Thread</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Rider Profile Viewer Modal */}
      <Modal
        visible={Boolean(viewingRider)}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={() => setViewingRider(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.postAvatar}>
                  <Text style={styles.postAvatarText}>
                    {viewingRider ? getRacePlate(viewingRider.handle, viewingRider.name) : '#DS'}
                  </Text>
                </View>
                <View>
                  <Text style={styles.modalTitle}>{viewingRider?.name}</Text>
                  <Text style={styles.myMeta}>
                    {viewingRider?.handle} · {viewingRider?.homeLake}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setViewingRider(null)}
                hitSlop={6}
                style={styles.modalCloseBtn}
                accessibilityLabel="Close profile"
              >
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </Pressable>
            </View>

            <View style={styles.profileChipBar}>
              <View style={styles.badgePill}>
                <Text style={styles.badgePillTxt}>{viewingRider?.badge}</Text>
              </View>
              <Text style={styles.profileSkiLabel}>{viewingRider?.ski}</Text>
            </View>

            <Text style={styles.attachTitle}>Recent Club Posts ({riderModalPosts.length})</Text>
            {riderModalPosts.map((p) => (
              <View key={p.id} style={styles.miniPostRow}>
                <Text style={styles.miniPostCat}>
                  {p.category}
                  {p.gpsBadge ? ` · ${p.gpsBadge.peakMph.toFixed(1)} MPH` : ''}
                </Text>
                <Text style={styles.miniPostCap} numberOfLines={2}>
                  {p.caption}
                </Text>
              </View>
            ))}

            {viewingRider && viewingRider.handle !== riderProfile.handle ? (
              <Pressable
                onPress={() => {
                  blockRider(viewingRider.handle);
                  setViewingRider(null);
                }}
                style={styles.sheetDangerBtn}
              >
                <Ionicons name="ban-outline" size={16} color={COLORS.red} />
                <Text style={styles.sheetDangerTxt}>Block {viewingRider.handle}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Post Options Sheet (Report / Block / Delete) */}
      <Modal
        visible={Boolean(actionPost)}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={() => setActionPost(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setActionPost(null)}>
          <Pressable style={styles.sheetCard} onPress={() => {}}>
            <Text style={styles.sheetTitle}>Post options</Text>
            {actionPost && actionPost.authorHandle === riderProfile.handle ? (
              <Pressable
                onPress={() => {
                  deleteClubPost(actionPost.id);
                  setActionPost(null);
                }}
                style={styles.sheetDangerBtn}
              >
                <Ionicons name="trash-outline" size={16} color={COLORS.red} />
                <Text style={styles.sheetDangerTxt}>Delete my post</Text>
              </Pressable>
            ) : actionPost ? (
              <>
                <Text style={styles.sheetSub}>Report this post to Dean Strong moderators</Text>
                {['Spam or scam', 'Inappropriate content', 'Harassment', 'Unsafe riding'].map((reason) => (
                  <Pressable
                    key={reason}
                    onPress={() => {
                      reportClubPost(actionPost.id, reason);
                      setActionPost(null);
                    }}
                    style={styles.sheetBtn}
                  >
                    <Ionicons name="flag-outline" size={16} color={COLORS.ink} />
                    <Text style={styles.sheetBtnTxt}>{reason}</Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => {
                    hideClubPost(actionPost.id);
                    setActionPost(null);
                  }}
                  style={styles.sheetBtn}
                >
                  <Ionicons name="eye-off-outline" size={16} color={COLORS.ink} />
                  <Text style={styles.sheetBtnTxt}>Hide this post</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    blockRider(actionPost.authorHandle);
                    setActionPost(null);
                  }}
                  style={styles.sheetDangerBtn}
                >
                  <Ionicons name="ban-outline" size={16} color={COLORS.red} />
                  <Text style={styles.sheetDangerTxt}>Block {actionPost.authorHandle}</Text>
                </Pressable>
              </>
            ) : null}
            <Pressable onPress={() => setActionPost(null)} style={styles.sheetCancel}>
              <Text style={styles.sheetCancelTxt}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Club Rules (shown once before first post — App Store UGC requirement) */}
      <Modal
        visible={Boolean(rulesOpenFor)}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={() => setRulesOpenFor(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rider Club Rules</Text>
            <Text style={styles.sheetSub}>Keep it fast, fun and respectful. By posting you agree to:</Text>
            {[
              'No harassment, hate, nudity or threats — zero tolerance.',
              'No spam, scams or selling stolen parts.',
              'Only post photos/videos you own. Ride safe & legal.',
              'Anything reported is reviewed within 24 hours; offenders are removed.',
            ].map((rule) => (
              <View key={rule} style={styles.ruleRow}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.green} />
                <Text style={styles.ruleTxt}>{rule}</Text>
              </View>
            ))}
            <Pressable
              onPress={() => {
                const kind = rulesOpenFor;
                acceptClubRules();
                setRulesOpenFor(null);
                setTimeout(() => {
                  if (kind === 'post') setPostModalOpen(true);
                  if (kind === 'topic') setTopicModalOpen(true);
                }, 220);
              }}
              style={[styles.composeBtn, { alignSelf: 'stretch', justifyContent: 'center', minHeight: 46 }]}
            >
              <Text style={styles.composeBtnText}>I Agree — Continue</Text>
            </Pressable>
            <Pressable onPress={() => setRulesOpenFor(null)} style={styles.sheetCancel}>
              <Text style={styles.sheetCancelTxt}>Not now</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  emptyFeed: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
    paddingHorizontal: 20,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyFeedTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 15,
    fontWeight: '700',
  },
  emptyFeedSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    textAlign: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    padding: 16,
    paddingBottom: 28,
    gap: 8,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  sheetTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    lineHeight: 23,
    fontWeight: '700',
  },
  sheetSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    fontWeight: '600',
  },
  sheetBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sheetBtnTxt: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
  },
  sheetDangerBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.red,
    marginTop: 4,
  },
  sheetDangerTxt: {
    color: COLORS.red,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
  },
  sheetCancel: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCancelTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  ruleTxt: {
    flex: 1,
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  safeTop: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  canvas: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 34,
  },
  myProfileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
  },
  myAvatar: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myAvatarPlate: {
    color: COLORS.voltBg,
    fontFamily: FONTS.monoBold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  myNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  myName: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  ecuMiniPill: {
    backgroundColor: COLORS.voltBg,
    borderWidth: 1,
    borderColor: '#D4D98C',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  ecuMiniText: {
    color: COLORS.voltInk,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  myMeta: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 2,
  },
  myMphBox: {
    alignItems: 'center',
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  myMphVal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  myMphLbl: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '700',
  },
  topControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  segWrap: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 3,
    gap: 3,
  },
  segBtn: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: RADIUS.xs,
  },
  segBtnActive: {
    backgroundColor: COLORS.navy,
  },
  segTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  segTxtActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  composeBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.red,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
  },
  composeBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  filterRow: {
    gap: 7,
    paddingRight: 16,
  },
  filterPill: {
    minHeight: 38,
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  filterPillActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  filterTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  filterTxtActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  feedList: {
    gap: 12,
  },
  postCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
  },
  postAvatar: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postAvatarText: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 12,
    fontWeight: '700',
  },
  postAuthorLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  postAuthor: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  badgePill: {
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C7D6EE',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: RADIUS.xs,
  },
  badgePillTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  postMeta: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 1,
  },
  catTag: {
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  catTagTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  mediaBox: {
    width: '100%',
    height: 220,
    backgroundColor: COLORS.carbon,
    position: 'relative',
    overflow: 'hidden',
  },
  mediaImg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,13,17,0.34)',
  },
  playCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(196,48,28,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  videoChip: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(17,19,23,0.9)',
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: RADIUS.xs,
  },
  videoChipTxt: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  gpsOverlayBar: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(17,19,23,0.92)',
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  gpsLeft: {
    borderRightWidth: 1,
    borderRightColor: COLORS.carbonBorder,
    paddingRight: 10,
  },
  gpsMph: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  gpsSplit: {
    color: COLORS.voltBg,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  gpsSetup: {
    color: '#F1F5F9',
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  gpsEcu: {
    color: '#86EFAC',
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  postCaption: {
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  postActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 8,
  },
  actionBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  actionTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  commentsBox: {
    backgroundColor: COLORS.photoStage,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 12,
    gap: 8,
  },
  noComments: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  commentRow: {
    gap: 2,
  },
  commentAuthor: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  commentTime: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontWeight: '500',
  },
  commentText: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  commentInputRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 2,
  },
  commentInput: {
    flex: 1,
    minHeight: 40,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
  },
  sendMiniBtn: {
    width: 44,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  threadCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 8,
  },
  threadTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topicBadge: {
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C7D6EE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  topicBadgeTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  threadTime: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  threadTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 15,
    fontWeight: '700',
  },
  threadAuthor: {
    color: COLORS.muted,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  threadBody: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  threadFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  threadRepliesCount: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 16,
    gap: 11,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    lineHeight: 23,
    fontWeight: '700',
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  catGridPill: {
    width: '48.7%',
    minHeight: 40,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  mediaPickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  uploadPicBtn: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
  },
  uploadPicTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  thumbRow: {
    gap: 8,
    paddingVertical: 2,
  },
  thumbCard: {
    width: 78,
    borderRadius: RADIUS.sm,
    borderWidth: 2,
    borderColor: COLORS.border,
    overflow: 'hidden',
    backgroundColor: COLORS.photoStage,
  },
  thumbCardActive: {
    borderColor: COLORS.navy,
  },
  thumbImg: {
    width: '100%',
    height: 44,
  },
  thumbTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 3,
  },
  modalInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minHeight: 42,
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  attachGpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  attachTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  attachSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 1,
  },
  publishBtn: {
    minHeight: 46,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  publishBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  disabledHint: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
    textAlign: 'center',
    marginTop: -4,
  },
  profileChipBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  profileSkiLabel: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  miniPostRow: {
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 3,
  },
  miniPostCat: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontWeight: '700',
  },
  miniPostCap: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.82,
  },
});

const hub = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 14,
    gap: 8,
  },
  eyebrow: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  title: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
  },
  body: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  link: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
  runRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  runRank: {
    width: 22,
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  runMph: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  runMeta: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 46,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.red,
    marginTop: 4,
  },
  primaryBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  outlineBtnTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
});

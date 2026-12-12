import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS } from '../src/theme/tokens';
import { CommandHeader } from '../src/components/CommandHeader';
import {
  BRAND_IMAGES,
  CHAMPIONSHIP_YEARS,
  RACE_GALLERY,
  RIDER_TESTIMONIALS,
} from '../src/lib/storeCatalog';

export default function WinnersCircleScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CommandHeader
        showBack
        title="Winner's Circle"
        subtitle="8× Pro Stock World Champions · Est. 1995"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <Image source={BRAND_IMAGES.raceHoleshot3Wide} style={styles.heroImg} resizeMode="cover" />
          <View style={styles.heroBody}>
            <Text style={styles.eyebrow}>DEAN&apos;S TEAM RACING HERITAGE</Text>
            <Text style={styles.heroTitle}>Eight Pro Stock World Championships</Text>
            <Text style={styles.heroSub}>
              Thirty-plus years of IJSBA Pro Stock, AquaX, and Mark Hahn Endurance testing built out
              of our Winter Park race shop. Every customer reflash and Stage Kit runs the same
              calibration architecture proven under race buoys.
            </Text>

            <View style={styles.yearsRow}>
              {CHAMPIONSHIP_YEARS.map((yr) => (
                <View key={yr} style={styles.yearBadge}>
                  <Text style={styles.yearTxt}>{yr}</Text>
                </View>
              ))}
            </View>

            <View style={styles.ctaRow}>
              <Pressable onPress={() => router.push('/packages')} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnTxt}>Shop Stage Kits</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/reflash')} style={styles.navyBtn}>
                <Text style={styles.primaryBtnTxt}>Shop ECU Reflash</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.eyebrow}>CHAMPIONSHIP ARCHIVE</Text>
          <Text style={styles.sectionTitle}>Race Gallery</Text>
          {RACE_GALLERY.map((item) => (
            <View key={item.id} style={styles.galleryCard}>
              <Image source={item.image} style={styles.galleryImg} resizeMode="cover" />
              <View style={styles.galleryFoot}>
                <Text style={styles.galleryTitle}>{item.title}</Text>
                <Text style={styles.galleryCap}>{item.caption}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.eyebrow}>CUSTOMER PROOF</Text>
          <Text style={styles.sectionTitle}>Verified Rider Reviews</Text>
          {RIDER_TESTIMONIALS.map((rev) => (
            <View key={rev.id} style={styles.revCard}>
              <View style={styles.revHead}>
                <Text style={styles.revBadge}>{rev.badge.toUpperCase()}</Text>
                <Ionicons name="checkmark-circle" size={14} color={COLORS.green} />
              </View>
              <Text style={styles.revQuote}>&ldquo;{rev.quote}&rdquo;</Text>
              <Text style={styles.revAuthor}>
                {rev.author} · {rev.location}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, paddingBottom: 36, gap: 16 },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  heroImg: { width: '100%', height: 196 },
  heroBody: { padding: 14, gap: 8 },
  eyebrow: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  heroTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 25,
    lineHeight: 27,
    fontWeight: '700',
  },
  heroSub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  yearsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  yearBadge: {
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: COLORS.navy,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  yearTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  ctaRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  primaryBtn: {
    flex: 1,
    minHeight: 46,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navyBtn: {
    flex: 1,
    minHeight: 46,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
  section: { gap: 10 },
  sectionTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
  },
  galleryCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  galleryImg: { width: '100%', height: 180 },
  galleryFoot: { padding: 12, gap: 3 },
  galleryTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    fontWeight: '700',
  },
  galleryCap: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  revCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 13,
    gap: 6,
  },
  revHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  revBadge: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  revQuote: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  revAuthor: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
});

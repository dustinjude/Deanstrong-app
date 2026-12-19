import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../src/theme/tokens';
import { CommandHeader } from '../src/components/CommandHeader';
import { DealerWorkbenchPanel } from '../src/components/DealerWorkbenchPanel';

export default function ScannerScreen() {
  return (
    <SafeAreaView style={styles.safeTop} edges={['top']}>
      <CommandHeader
        showBack
        title="Part Number Scanner"
        subtitle="Scan a part-number label or look up any SKU"
      />
      <View style={styles.canvas}>
        <ScrollView contentContainerStyle={styles.content}>
          <DealerWorkbenchPanel autoExpandScanner />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
    paddingBottom: 32,
  },
});

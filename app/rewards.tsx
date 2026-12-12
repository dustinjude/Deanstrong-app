import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useAppState } from '../src/context/AppStateContext';

export default function RewardsRedirectScreen() {
  const router = useRouter();
  const { requestAccountSection } = useAppState();
  useEffect(() => {
    requestAccountSection('rewards');
    router.replace('/(tabs)/account');
  }, [requestAccountSection, router]);
  return null;
}

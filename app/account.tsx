import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useAppState } from '../src/context/AppStateContext';

export default function AccountRedirectScreen() {
  const router = useRouter();
  const { requestAccountSection } = useAppState();
  useEffect(() => {
    requestAccountSection('profile');
    router.replace('/(tabs)/account');
  }, [requestAccountSection, router]);
  return null;
}

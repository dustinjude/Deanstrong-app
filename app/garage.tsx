import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useAppState } from '../src/context/AppStateContext';

export default function GarageRedirectScreen() {
  const router = useRouter();
  const { requestAccountSection } = useAppState();
  useEffect(() => {
    requestAccountSection('garage');
    router.replace('/(tabs)/account');
  }, [requestAccountSection, router]);
  return null;
}

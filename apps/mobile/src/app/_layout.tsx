import { Lora_400Regular } from '@expo-google-fonts/lora/400Regular';
import { Lora_400Regular_Italic } from '@expo-google-fonts/lora/400Regular_Italic';
import { Lora_500Medium } from '@expo-google-fonts/lora/500Medium';
import { Outfit_400Regular } from '@expo-google-fonts/outfit/400Regular';
import { Outfit_500Medium } from '@expo-google-fonts/outfit/500Medium';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { BrandSplash } from '../components/BrandSplash';
import { notificationsSupported, scheduleTodayInHistory } from '../lib/notify';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useStore } from '../lib/store';
import { startAutoSync, syncNow } from '../lib/sync';
import { color } from '../theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold, Lora_400Regular, Lora_500Medium, Lora_400Regular_Italic,
  });
  const hydrated = useStore((s) => s.hydrated);
  const ready = (fontsLoaded || !!fontError) && hydrated;
  const [launched, setLaunched] = useState(false);
  const onLaunched = useCallback(() => setLaunched(true), []);

  useEffect(() => {
    if (!ready) return;
    void SplashScreen.hideAsync().catch(() => {});
    startAutoSync();
    void syncNow().then(() => scheduleTodayInHistory()).catch(() => {});
    if (!notificationsSupported) return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = r.notification.request.content.data?.url;
      if (typeof url === 'string') router.push(url as never);
    });
    return () => sub.remove();
  }, [ready]);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.parchment } }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(app)" />
        <Stack.Screen name="setup" />
        <Stack.Screen name="join" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
      </Stack>
      {launched ? null : <BrandSplash onDone={onLaunched} />}
    </SafeAreaProvider>
  );
}

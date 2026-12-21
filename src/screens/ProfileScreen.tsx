/**
 * Profile screen — opened from the Today tab (tap the avatar). Holds account +
 * cloud sync: sign in / sign up when signed out, the account + sign-out when signed
 * in, and a "local only" note when Supabase isn't configured. The app itself is
 * never gated on auth — signing in simply turns on cloud sync.
 */

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import { SafeAreaView } from 'react-native-safe-area-context';
import { amiri, colors, ff, fs, radius, space } from '../theme/tokens';
import { row, textStart, writingDirection } from '../theme/rtl';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../state/auth';
import { useSettings } from '../state/settings';
import { useStore } from '../state/store';
import { LanguageToggle } from '../components/LanguageToggle';
import { BackButton } from '../components/BackButton';
import { ReadingsSetupCard } from '../components/ReadingsSetupCard';
import { ib } from '../i18n/ibadahStrings';
import { Dropdown } from '../components/Dropdown';
import { CALC_METHODS } from '../data/prayerTimes';
import { usePrayerTimes } from '../data/PrayerTimesContext';
import { t as fmt, type Lang } from '../i18n/strings';
import { useClock } from '../state/clock';
import { loadLocalBackups, loadState, type StoredBackup } from '../state/persistence';
import { runBackup } from '../data/backupsRepo';

const LOCALE: Record<Lang, string> = { en: 'en-US', tr: 'tr-TR', ar: 'ar-SA' };

const T: Record<Lang, Record<string, string>> = {
  en: {
    profile: 'Profile', close: 'Close',
    welcome: 'Sync your day', sub: 'Sign in to keep your day in sync across devices.',
    email: 'Email', password: 'Password', name: 'Name',
    signIn: 'Sign in', signUp: 'Create account',
    toSignUp: 'New here?', toSignUpLink: 'Sign up', toSignIn: 'Already have an account?', toSignInLink: 'Sign in',
    checkEmail: 'Check your email to confirm your account.',
    signedIn: 'Signed in', syncing: 'Your day syncs to the cloud.', signOut: 'Sign out',
    localOnly: 'Cloud sync isn’t set up — Nidham is running locally on this device.',
    prayerTimes: 'Prayer times', method: 'Calculation method',
    reset: 'Reset all data', resetConfirm: 'Tap again to start fresh',
    backup: 'Backup', lastBackup: 'Last copy', noBackup: 'No copy yet', nothingSaved: 'Nothing saved yet',
    phoneCloud: 'on this phone and in the cloud', phoneOnly: 'on this phone only', backupNow: 'Back up now',
  },
  tr: {
    profile: 'Profil', close: 'Kapat',
    welcome: 'Gününü eşitle', sub: 'Gününü cihazlar arasında eşitlemek için giriş yap.',
    email: 'E-posta', password: 'Şifre', name: 'İsim',
    signIn: 'Giriş yap', signUp: 'Hesap oluştur',
    toSignUp: 'Yeni misin?', toSignUpLink: 'Kaydol', toSignIn: 'Zaten hesabın var mı?', toSignInLink: 'Giriş yap',
    checkEmail: 'Hesabını onaylamak için e-postanı kontrol et.',
    signedIn: 'Giriş yapıldı', syncing: 'Günün buluta eşitleniyor.', signOut: 'Çıkış yap',
    localOnly: 'Bulut eşitleme kurulu değil — Nidham bu cihazda yerel çalışıyor.',
    prayerTimes: 'Namaz vakitleri', method: 'Hesaplama yöntemi',
    reset: 'Tüm verileri sıfırla', resetConfirm: 'Sıfırdan başlamak için tekrar dokun',
    backup: 'Yedek', lastBackup: 'Son kopya', noBackup: 'Henüz kopya yok', nothingSaved: 'Henüz kayıtlı veri yok',
    phoneCloud: 'bu telefonda ve bulutta', phoneOnly: 'yalnızca bu telefonda', backupNow: 'Şimdi yedekle',
  },
  ar: {
    profile: 'الملف', close: 'إغلاق',
    welcome: 'زامِن يومك', sub: 'سجّل الدخول لمزامنة يومك عبر أجهزتك.',
    email: 'البريد الإلكتروني', password: 'كلمة المرور', name: 'الاسم',
    signIn: 'تسجيل الدخول', signUp: 'إنشاء حساب',
    toSignUp: 'جديد هنا؟', toSignUpLink: 'أنشئ حسابًا', toSignIn: 'لديك حساب؟', toSignInLink: 'سجّل الدخول',
    checkEmail: 'تحقّق من بريدك لتأكيد حسابك.',
    signedIn: 'تم تسجيل الدخول', syncing: 'يومك يُزامَن مع السحابة.', signOut: 'تسجيل الخروج',
    localOnly: 'المزامنة السحابية غير مُهيّأة — يعمل نِظام محليًا على هذا الجهاز.',
    prayerTimes: 'أوقات الصلاة', method: 'طريقة الحساب',
    reset: 'إعادة تعيين كل البيانات', resetConfirm: 'اضغط مرة أخرى للبدء من جديد',
    backup: 'النسخ الاحتياطي', lastBackup: 'آخر نسخة', noBackup: 'لا توجد نسخة بعد', nothingSaved: 'لا بيانات محفوظة بعد',
    phoneCloud: 'على هذا الهاتف وفي السحابة', phoneOnly: 'على هذا الهاتف فقط', backupNow: 'انسخ الآن',
  },
};

export function ProfileScreen({ onClose, gate = false }: { onClose?: () => void; gate?: boolean }) {
  const { lang, isRTL, strings } = useI18n();
  const { configured, session, user, signIn, signUp, signOut } = useAuth();
  const { method, setMethod, asr, setAsr, hijriOffset, setHijriOffset, place, setPlace } = useSettings();
  const { coords, loading: locating, locate } = usePrayerTimes();
  const { resetData } = useStore();
  const t = T[lang];

  const { nowISO } = useClock();
  const userId = user?.id ?? null;
  const [lastBackup, setLastBackup] = useState<StoredBackup | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  useEffect(() => {
    loadLocalBackups(userId).then((list) => setLastBackup(list[0] ?? null));
  }, [userId]);
  const backupNow = async () => {
    setBackingUp(true);
    const state = await loadState(userId);
    if (state) setLastBackup(await runBackup(state, userId, nowISO()));
    else setBackupMsg(t.nothingSaved);
    setBackingUp(false);
  };

  // Where the prayer times are for. The phone's place name needs the network, so the
  // coordinates show until it arrives (and on web, where there is no reverse lookup).
  const [deviceName, setDeviceName] = useState<string | undefined>();
  useEffect(() => {
    if (!coords || coords.city) return;
    Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng })
      .then((r) => setDeviceName(r[0]?.city ?? r[0]?.region ?? undefined))
      .catch(() => {});
  }, [coords]);
  const placeName = coords ? coords.city ?? deviceName ?? `${coords.lat.toFixed(2)}, ${coords.lng.toFixed(2)}` : '';

  // A city by name, through Open-Meteo's free geocoding API (no key). Needed once; the
  // times themselves are computed on the phone. Phone geocoding needs location access,
  // which is exactly what's missing when someone types a city.
  const [cityText, setCityText] = useState('');
  const [finding, setFinding] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const findCity = async () => {
    const q = cityText.trim();
    if (!q || finding) return;
    setFinding(true);
    setPlaceError(null);
    try {
      const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=${lang}&name=${encodeURIComponent(q)}`);
      const hit = ((await res.json()) as { results?: { name?: string; country?: string; latitude?: unknown; longitude?: unknown }[] }).results?.[0];
      const { latitude: lat, longitude: lng } = hit ?? {};
      if (typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        setPlace({ lat, lng, city: [hit?.name, hit?.country].filter(Boolean).join(', ') || q });
        setCityText('');
      } else setPlaceError(strings.placeNotFound);
    } catch {
      setPlaceError(strings.placeNotFound);
    }
    setFinding(false);
  };
  const useMyLocation = async () => {
    // Once location is refused for good, only the phone's settings can turn it back on.
    const perm = await Location.getForegroundPermissionsAsync().catch(() => null);
    if (Platform.OS !== 'web' && perm && !perm.granted && !perm.canAskAgain) {
      Linking.openSettings().catch(() => {});
      return;
    }
    setPlace(null);
    locate();
  };

  const [confirmReset, setConfirmReset] = useState(false);
  const doReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    resetData();
    setConfirmReset(false);
    onClose?.();
  };

  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async () => {
    if (busy || !email.trim() || !password) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = mode === 'in' ? await signIn(email, password) : await signUp(email, password, name.trim() || undefined);
    setBusy(false);
    if (res.error) setError(res.error);
    else if (mode === 'up' && !session) setNotice(t.checkEmail);
  };

  const input = (value: string, onChange: (v: string) => void, placeholder: string, opts?: { secure?: boolean; email?: boolean; flex?: boolean; onSubmit?: () => void }) => (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.faint}
      secureTextEntry={opts?.secure}
      autoCapitalize={opts?.email ? 'none' : 'sentences'}
      keyboardType={opts?.email ? 'email-address' : 'default'}
      onSubmitEditing={opts?.onSubmit}
      style={[styles.input, opts?.flex && styles.inputFlex, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}
    />
  );

  return (
    <SafeAreaView style={styles.screen}>
      <View style={[styles.top, { flexDirection: row(isRTL), justifyContent: gate ? 'flex-end' : 'space-between' }]}>
        {!gate && <BackButton onPress={() => onClose?.()} label={t.close} />}
        <LanguageToggle />
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[styles.brand, { flexDirection: row(isRTL) }]}>
          <Text style={styles.brandName}>Nidham</Text>
          <Text style={styles.brandScript}>نِظام</Text>
        </View>

        {!configured ? (
          <Text style={[styles.sub, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{t.localOnly}</Text>
        ) : session ? (
          /* Signed in */
          <View style={styles.account}>
            <View style={styles.avatarBig}>
              <Text style={styles.avatarBigText}>
                {(((user?.user_metadata?.display_name as string | undefined) ?? user?.email ?? '?').trim()[0] ?? '?').toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.title, { textAlign: 'center' }]}>{user?.user_metadata?.display_name ?? user?.email}</Text>
            <View style={[styles.statusRow, { flexDirection: row(isRTL) }]}>
              <View style={styles.dot} />
              <Text style={styles.statusText}>{t.signedIn}</Text>
            </View>
            <Text style={[styles.sub, { textAlign: 'center' }]}>{t.syncing}</Text>
            <Pressable onPress={signOut} style={styles.outlineButton}>
              <Text style={styles.outlineButtonText}>{t.signOut}</Text>
            </Pressable>
          </View>
        ) : (
          /* Signed out — auth form */
          <View>
            <Text style={[styles.title, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{t.welcome}</Text>
            <Text style={[styles.sub, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{t.sub}</Text>
            <View style={styles.form}>
              {mode === 'up' && input(name, setName, t.name)}
              {input(email, setEmail, t.email, { email: true })}
              {input(password, setPassword, t.password, { secure: true })}
              {error && <Text style={styles.error}>{error}</Text>}
              {notice && <Text style={styles.notice}>{notice}</Text>}
              <Pressable onPress={submit} disabled={busy} style={[styles.button, busy && styles.buttonBusy]}>
                {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.buttonText}>{mode === 'in' ? t.signIn : t.signUp}</Text>}
              </Pressable>
              <Pressable onPress={() => { setMode(mode === 'in' ? 'up' : 'in'); setError(null); setNotice(null); }} hitSlop={8}>
                <Text style={styles.toggle}>
                  {mode === 'in' ? t.toSignUp : t.toSignIn}{' '}
                  <Text style={styles.toggleLink}>{mode === 'in' ? t.toSignUpLink : t.toSignInLink}</Text>
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Prayer times — the place they are for, the method, the Asr rule */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { textAlign: textStart(isRTL) }]}>{t.prayerTimes.toUpperCase()}</Text>
          <View style={styles.groups}>
            <View style={styles.group}>
              {coords ? (
                <Text style={[styles.sectionSub, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>
                  {fmt(place ? strings.placeChosen : strings.placeFromPhone, { place: placeName })}
                </Text>
              ) : locating ? (
                <ActivityIndicator color={colors.green} style={styles.selfStart} />
              ) : (
                <Text style={[styles.sectionSub, styles.placeMissing, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{strings.placeNone}</Text>
              )}
              <View style={[styles.cityRow, { flexDirection: row(isRTL) }]}>
                {input(cityText, setCityText, strings.placeCityHint, { flex: true, onSubmit: findCity })}
                <Pressable onPress={findCity} disabled={finding} style={[styles.setButton, finding && styles.buttonBusy]} accessibilityRole="button">
                  {finding ? <ActivityIndicator color={colors.green} /> : <Text style={styles.backupButtonText}>{strings.placeSet}</Text>}
                </Pressable>
              </View>
              {placeError && <Text style={[styles.error, { textAlign: textStart(isRTL) }]}>{placeError}</Text>}
              {(place || (!coords && !locating)) && (
                <Pressable onPress={useMyLocation} hitSlop={8} accessibilityRole="button" style={styles.selfStart}>
                  <Text style={styles.link}>{strings.placeUseLocation}</Text>
                </Pressable>
              )}
            </View>
            <View style={styles.group}>
              <Text style={[styles.sectionSub, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{t.method}</Text>
              <Dropdown value={method} options={CALC_METHODS} onSelect={setMethod} />
            </View>
            <View style={styles.group}>
              <Text style={[styles.sectionSub, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>{strings.asrRule}</Text>
              <Dropdown
                value={asr === 'hanafi' ? 1 : 0}
                options={[{ id: 0, name: strings.asrStandard }, { id: 1, name: strings.asrHanafi }]}
                onSelect={(id) => setAsr(id === 1 ? 'hanafi' : 'shafi')}
              />
            </View>
          </View>
        </View>

        {/* My readings — which show, and pages a day (each person's own) */}
        {!gate && (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { textAlign: textStart(isRTL) }]}>{ib(lang, 'setupTitle').toUpperCase()}</Text>
            <ReadingsSetupCard />
          </View>
        )}

        {/* Hijri date — Umm al-Qura, with a day's adjustment either way */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { textAlign: textStart(isRTL) }]}>{strings.hijriCalendar.toUpperCase()}</Text>
          <Dropdown
            value={hijriOffset}
            options={[{ id: 0, name: strings.hijriUmmAlQura }, { id: -1, name: strings.hijriEarlier }, { id: 1, name: strings.hijriLater }]}
            onSelect={setHijriOffset}
          />
        </View>

        {/* Backup — the safety net: when the last copy was made and where it lives. */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { textAlign: textStart(isRTL) }]}>{t.backup.toUpperCase()}</Text>
          <Text style={[styles.sectionSub, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>
            {lastBackup
              ? `${t.lastBackup}: ${new Date(lastBackup.backup.createdAt).toLocaleString(LOCALE[lang], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
              : backupMsg ?? t.noBackup}
          </Text>
          {lastBackup && (
            <Text style={[styles.backupWhere, { textAlign: textStart(isRTL), writingDirection: writingDirection(isRTL) }]}>
              {lastBackup.cloud ? t.phoneCloud : t.phoneOnly}
            </Text>
          )}
          <Pressable onPress={backupNow} disabled={backingUp} style={[styles.backupButton, backingUp && styles.buttonBusy]} accessibilityRole="button">
            {backingUp ? <ActivityIndicator color={colors.green} /> : <Text style={styles.backupButtonText}>{t.backupNow}</Text>}
          </Pressable>
        </View>

        {/* Reset all data — hidden for now (kept in code, not surfaced in the UI). */}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream, paddingHorizontal: space.screen },
  top: { alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  body: { paddingTop: 28, gap: 6, paddingBottom: 40 },
  brand: { alignItems: 'baseline', gap: 9, marginBottom: 18 },
  brandName: { fontSize: fs(24), fontFamily: ff('800'), color: colors.ink, letterSpacing: -0.5 },
  brandScript: { fontFamily: amiri(), fontSize: fs(21), color: colors.green },
  title: { fontSize: fs(24), fontFamily: ff('700'), color: colors.ink, letterSpacing: -0.3 },
  sub: { fontSize: fs(13.5), fontFamily: ff('500'), color: colors.muted, lineHeight: 20 },
  form: { gap: 12, marginTop: 20 },
  input: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.inner,
    paddingHorizontal: 15, paddingVertical: 14, fontSize: fs(15), fontFamily: ff('500'), color: colors.ink,
  },
  error: { fontSize: fs(12.5), fontFamily: ff('600'), color: colors.rust },
  notice: { fontSize: fs(12.5), fontFamily: ff('600'), color: colors.green },
  button: { backgroundColor: colors.green, borderRadius: radius.inner, paddingVertical: 15, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  buttonBusy: { opacity: 0.7 },
  buttonText: { color: colors.white, fontSize: fs(15), fontFamily: ff('700') },
  toggle: { textAlign: 'center', fontSize: fs(13), fontFamily: ff('600'), color: colors.muted, marginTop: 6 },
  toggleLink: { fontFamily: ff('700'), color: colors.green, textDecorationLine: 'underline' },
  account: { alignItems: 'center', gap: 12, marginTop: 20 },
  avatarBig: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  avatarBigText: { color: colors.white, fontFamily: ff('700'), fontSize: fs(30) },
  statusRow: { alignItems: 'center', gap: 7 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green },
  statusText: { fontSize: fs(13), fontFamily: ff('700'), color: colors.green },
  outlineButton: { marginTop: 8, borderWidth: 1, borderColor: colors.border, borderRadius: radius.inner, paddingVertical: 13, paddingHorizontal: 40, alignItems: 'center' },
  outlineButtonText: { fontSize: fs(14), fontFamily: ff('700'), color: colors.rust },
  section: { marginTop: 34, gap: 4, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 22 },
  sectionLabel: { fontSize: fs(11), fontFamily: ff('700'), color: colors.muted2, letterSpacing: 0.7 },
  sectionSub: { fontSize: fs(13.5), fontFamily: ff('600'), color: colors.ink },
  groups: { gap: 18 },
  group: { gap: 8 },
  placeMissing: { color: colors.rust },
  cityRow: { alignItems: 'stretch', gap: 8 },
  inputFlex: { flex: 1 },
  selfStart: { alignSelf: 'flex-start' },
  setButton: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.inner, paddingHorizontal: 18, minWidth: 80, alignItems: 'center', justifyContent: 'center' },
  link: { fontSize: fs(13), fontFamily: ff('700'), color: colors.green, textDecorationLine: 'underline' },
  backupWhere: { fontSize: fs(12.5), fontFamily: ff('500'), color: colors.muted },
  backupButton: { marginTop: 10, alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.border, borderRadius: radius.inner, paddingVertical: 11, paddingHorizontal: 18, minWidth: 140, alignItems: 'center' },
  backupButtonText: { fontSize: fs(14), fontFamily: ff('700'), color: colors.green },
  resetButton: { marginTop: 26, alignItems: 'center', paddingVertical: 10 },
  resetText: { fontSize: fs(13), fontFamily: ff('600'), color: colors.muted2 },
  resetTextConfirm: { color: colors.rust, fontFamily: ff('700') },
});

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Eye, EyeOff, Moon, Sun } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import {
  getFriendlyAuthError,
  registerWithEmail,
  resetPassword,
  signInWithEmail,
  signInWithGoogle,
} from '../firebase';
import type { ThemePalette } from '../theme';
import type { ThemeMode } from '../types';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthScreenProps {
  theme: ThemePalette;
  onToggleTheme: (next: ThemeMode) => void;
}

export function AuthScreen({ theme, onToggleTheme }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleSubmit = async () => {
    setError('');
    setNotice('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await resetPassword(trimmedEmail);
        setNotice(`Password reset link sent to ${trimmedEmail}.`);
      } catch (err) {
        setError(getFriendlyAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Enter your name so we can personalize your diary.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setLoading(true);
      try {
        await registerWithEmail(name.trim(), trimmedEmail, password);
      } catch (err) {
        setError(getFriendlyAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password) {
      setError('Enter your password.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(trimmedEmail, password);
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: theme.bg }]}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <View style={styles.brandRow}>
            <Image source={require('../../assets/icon.png')} style={styles.logo} />
            <Text style={[styles.brand, { color: theme.primaryText }]}>VitalPlate</Text>
          </View>
          <Pressable
            onPress={() => onToggleTheme(theme.mode === 'dark' ? 'light' : 'dark')}
            style={[styles.themeBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            {theme.mode === 'dark' ? (
              <Sun size={16} color="#F5AE46" />
            ) : (
              <Moon size={16} color="#4F46E5" />
            )}
            <Text style={[styles.themeText, { color: theme.text }]}>
              {theme.mode === 'dark' ? 'Light' : 'Dark'}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.heading, { color: theme.text }]}>
            {mode === 'login'
              ? 'Sign in to VitalPlate'
              : mode === 'register'
                ? 'Create your account'
                : 'Reset your password'}
          </Text>
          <Text style={[styles.sub, { color: theme.muted }]}>
            {mode === 'login'
              ? 'Continue to your personal nutrition diary.'
              : mode === 'register'
                ? 'Start fresh with an empty meal and fitness log.'
                : 'Enter your account email to receive a reset link.'}
          </Text>

          {mode !== 'reset' && (
            <View style={[styles.tabs, { backgroundColor: theme.surface }]}>
              {(['login', 'register'] as const).map((tab) => {
                const active = mode === tab;
                return (
                  <Pressable
                    key={tab}
                    onPress={() => switchMode(tab)}
                    style={[styles.tab, active && { backgroundColor: theme.card }]}
                  >
                    <Text style={[styles.tabText, { color: active ? theme.text : theme.muted }]}>
                      {tab === 'login' ? 'Sign in' : 'Create account'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {mode === 'register' && (
            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.muted }]}>Full name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
            </View>
          )}

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.muted }]}>Email address</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="you@example.com"
              placeholderTextColor={theme.subtle}
              style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
            />
          </View>

          {mode !== 'reset' && (
            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: theme.muted }]}>Password</Text>
                {mode === 'login' && (
                  <Pressable onPress={() => switchMode('reset')}>
                    <Text style={[styles.link, { color: theme.primaryText }]}>Forgot password?</Text>
                  </Pressable>
                )}
              </View>
              <View style={[styles.passwordWrap, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter password'}
                  placeholderTextColor={theme.subtle}
                  style={[styles.passwordInput, { color: theme.text }]}
                />
                <Pressable onPress={() => setShowPassword((prev) => !prev)} style={styles.eyeBtn}>
                  {showPassword ? (
                    <EyeOff size={18} color={theme.muted} />
                  ) : (
                    <Eye size={18} color={theme.muted} />
                  )}
                </Pressable>
              </View>
            </View>
          )}

          {mode === 'register' && (
            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.muted }]}>Confirm password</Text>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showPassword}
                placeholder="Re-enter password"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
            </View>
          )}

          {error ? (
            <View style={[styles.banner, { backgroundColor: theme.dangerSoft }]}>
              <Text style={[styles.bannerText, { color: theme.danger }]}>{error}</Text>
            </View>
          ) : null}

          {notice ? (
            <View style={[styles.banner, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.bannerText, { color: theme.primaryText }]}>{notice}</Text>
            </View>
          ) : null}

          <Pressable
            disabled={loading || googleLoading}
            onPress={() => void handleSubmit()}
            style={[styles.submitBtn, { backgroundColor: theme.primary, opacity: loading || googleLoading ? 0.7 : 1 }]}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>
                {mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Send reset link'}
              </Text>
            )}
          </Pressable>

          {mode !== 'reset' && (
            <>
              <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                <Text style={[styles.dividerText, { color: theme.subtle }]}>or</Text>
                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              </View>

              <Pressable
                disabled={loading || googleLoading}
                onPress={() => void handleGoogleSignIn()}
                style={[
                  styles.googleBtn,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    opacity: loading || googleLoading ? 0.7 : 1,
                  },
                ]}
              >
                {googleLoading ? (
                  <ActivityIndicator color={theme.text} />
                ) : (
                  <>
                    <Svg width={18} height={18} viewBox="0 0 24 24">
                      <Path
                        fill="#EA4335"
                        d="M12 10.2v3.92h5.45c-.24 1.26-.95 2.33-2.02 3.04l3.27 2.54c1.9-1.76 3-4.34 3-7.41 0-.71-.06-1.4-.18-2.09H12z"
                      />
                      <Path
                        fill="#34A853"
                        d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.27-2.54c-.9.61-2.05.97-3.35.97-2.58 0-4.76-1.74-5.54-4.08H3.08v2.57A9.99 9.99 0 0 0 12 22z"
                      />
                      <Path
                        fill="#FBBC05"
                        d="M6.46 13.92A5.99 5.99 0 0 1 6.15 12c0-.67.11-1.31.31-1.92V7.51H3.08A9.99 9.99 0 0 0 2 12c0 1.61.39 3.13 1.08 4.49l3.38-2.57z"
                      />
                      <Path
                        fill="#4285F4"
                        d="M12 6c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.99 14.7 2 12 2a9.99 9.99 0 0 0-8.92 5.51l3.38 2.57C7.24 7.74 9.42 6 12 6z"
                      />
                    </Svg>
                    <Text style={[styles.googleText, { color: theme.text }]}>
                      Continue with Google
                    </Text>
                  </>
                )}
              </Pressable>
            </>
          )}

          {mode === 'reset' && (
            <Pressable onPress={() => switchMode('login')} style={styles.backWrap}>
              <Text style={[styles.link, { color: theme.primaryText }]}>Back to sign in</Text>
            </Pressable>
          )}

          <Text style={[styles.footnote, { color: theme.subtle }]}>
            New accounts start with an empty diary—no sample entries or dummy data.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 20 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 34, height: 34, borderRadius: 9 },
  brand: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  themeText: { fontSize: 12, fontWeight: '600' },
  card: { borderRadius: 24, borderWidth: 1, padding: 22, gap: 14 },
  heading: { fontSize: 24, fontWeight: '800', letterSpacing: -0.3 },
  sub: { fontSize: 13, lineHeight: 19, marginTop: -8 },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 12 },
  tab: { flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 13, fontWeight: '700' },
  field: { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 12, fontWeight: '600' },
  link: { fontSize: 12, fontWeight: '600' },
  input: { height: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 14 },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    height: 46,
  },
  passwordInput: { flex: 1, paddingHorizontal: 14, fontSize: 14 },
  eyeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  banner: { borderRadius: 12, padding: 12 },
  bannerText: { fontSize: 12, lineHeight: 18 },
  submitBtn: { height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  submitText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 2 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 12, fontWeight: '600' },
  googleBtn: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleText: { fontSize: 14, fontWeight: '700' },
  backWrap: { alignItems: 'center', paddingTop: 4 },
  footnote: { fontSize: 11, textAlign: 'center', lineHeight: 16 },
});

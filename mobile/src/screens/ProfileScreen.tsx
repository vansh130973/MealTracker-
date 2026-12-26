import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Cloud, CreditCard, LogOut, Moon, Shield, Sun } from 'lucide-react-native';
import { API_BASE_URL } from '../firebase';
import { calculateBmrAndTargets } from '../rules';
import type { ThemePalette } from '../theme';
import type {
  ActivityLevel,
  DietPreference,
  Gender,
  GoalType,
  HealthProfile,
  SubscriptionStatus,
  ThemeMode,
} from '../types';

interface ProfileScreenProps {
  profile: HealthProfile;
  signedInEmail: string | null;
  subscription: SubscriptionStatus;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  theme: ThemePalette;
  onSaveProfile: (next: Omit<HealthProfile, 'email' | 'targets' | 'onboarded'>) => void;
  onToggleTheme: (theme: ThemeMode) => void;
  onSignOut: () => void;
}

export function ProfileScreen({
  profile,
  signedInEmail,
  subscription,
  isAdmin,
  onOpenAdmin,
  theme,
  onSaveProfile,
  onToggleTheme,
  onSignOut,
}: ProfileScreenProps) {
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(String(profile.age));
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [heightCm, setHeightCm] = useState(String(profile.heightCm));
  const [weightKg, setWeightKg] = useState(String(profile.weightKg));
  const [targetWeightKg, setTargetWeightKg] = useState(String(profile.targetWeightKg));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [goal, setGoal] = useState<GoalType>(profile.goal);
  const [dietPreference, setDietPreference] = useState<DietPreference>(profile.dietPreference);

  useEffect(() => {
    setName(profile.name);
    setAge(String(profile.age));
    setGender(profile.gender);
    setHeightCm(String(profile.heightCm));
    setWeightKg(String(profile.weightKg));
    setTargetWeightKg(String(profile.targetWeightKg));
    setActivityLevel(profile.activityLevel);
    setGoal(profile.goal);
    setDietPreference(profile.dietPreference);
  }, [profile]);

  const preview = useMemo(
    () =>
      calculateBmrAndTargets({
        age: Number(age) || 27,
        gender,
        heightCm: Number(heightCm) || 175,
        weightKg: Number(weightKg) || 74,
        activityLevel,
        goal,
      }),
    [age, gender, heightCm, weightKg, activityLevel, goal]
  );

  const handleSave = () => {
    onSaveProfile({
      name: name.trim() || 'Member',
      age: Math.max(14, Math.min(95, Math.round(Number(age) || 27))),
      gender,
      heightCm: Math.max(120, Math.min(230, Math.round(Number(heightCm) || 175))),
      weightKg: Math.max(35, Math.min(250, Math.round((Number(weightKg) || 74) * 10) / 10)),
      targetWeightKg: Math.max(35, Math.min(250, Math.round((Number(targetWeightKg) || 69) * 10) / 10)),
      activityLevel,
      goal,
      dietPreference,
      theme: theme.mode,
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.text }]}>Profile &amp; goals</Text>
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

      {/* Account Card */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.accountRow}>
          <Cloud size={20} color={theme.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.accountTitle, { color: theme.text }]} numberOfLines={1}>
              {signedInEmail || 'Cloud account connected'}
            </Text>
            <Text style={[styles.eyebrow, { color: theme.muted }]} numberOfLines={1}>
              Synced to {API_BASE_URL}
            </Text>
          </View>
          <Pressable onPress={onSignOut} style={[styles.signOutBtn, { borderColor: theme.border }]}>
            <LogOut size={14} color={theme.text} />
            <Text style={[styles.signOutText, { color: theme.text }]}>Sign out</Text>
          </Pressable>
        </View>
        {isAdmin && onOpenAdmin && (
          <Pressable
            onPress={onOpenAdmin}
            style={[styles.adminShortcut, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
          >
            <Shield size={16} color={theme.primaryText} />
            <Text style={{ color: theme.primaryText, fontSize: 13, fontWeight: '700' }}>
              Open Admin Console
            </Text>
          </Pressable>
        )}
      </View>

      {/* Subscription Status Card */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.accountRow}>
          <CreditCard size={20} color={theme.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.accountTitle, { color: theme.text }]}>
              {subscription.isActive
                ? `VitalPlate Pro (${
                    subscription.planId === 'friend_free'
                      ? 'Friend Free'
                      : subscription.planId === 'pro_yearly'
                        ? 'Annual'
                        : subscription.planId === 'pro_semiannual'
                          ? '6 Months'
                          : 'Monthly'
                  })`
                : 'Free plan'}
            </Text>
            <Text style={[styles.eyebrow, { color: theme.muted }]}>
              {subscription.isActive && subscription.currentPeriodEnd
                ? `Active through ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}`
                : 'AI Meal Snap & Coach require VitalPlate Pro (₹149/mo, ₹699/6 mo, or ₹1,199/yr).'}
            </Text>
          </View>
        </View>
      </View>

      {/* Live Target Preview */}
      <View style={[styles.previewCard, { backgroundColor: theme.primarySoft }]}>
        <Text style={[styles.eyebrow, { color: theme.primaryText }]}>Daily calorie budget</Text>
        <Text style={[styles.bigCal, { color: theme.text }]}>
          {preview.targets.calories.toLocaleString()} kcal
        </Text>
        <Text style={[styles.eyebrow, { color: theme.muted }]}>
          Protein {preview.targets.proteinG}g · Carbs {preview.targets.carbsG}g · Fat {preview.targets.fatG}g
        </Text>
      </View>

      {/* Body Metrics */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Body metrics &amp; plan</Text>

        <Text style={[styles.label, { color: theme.muted }]}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
        />

        <View style={styles.gridRow}>
          <View style={styles.gridCol}>
            <Text style={[styles.label, { color: theme.muted }]}>Age</Text>
            <TextInput
              keyboardType="numeric"
              value={age}
              onChangeText={setAge}
              style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
            />
          </View>
          <View style={styles.gridCol}>
            <Text style={[styles.label, { color: theme.muted }]}>Height (cm)</Text>
            <TextInput
              keyboardType="numeric"
              value={heightCm}
              onChangeText={setHeightCm}
              style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
            />
          </View>
        </View>

        <View style={styles.gridRow}>
          <View style={styles.gridCol}>
            <Text style={[styles.label, { color: theme.muted }]}>Weight (kg)</Text>
            <TextInput
              keyboardType="decimal-pad"
              value={weightKg}
              onChangeText={setWeightKg}
              style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
            />
          </View>
          <View style={styles.gridCol}>
            <Text style={[styles.label, { color: theme.muted }]}>Target (kg)</Text>
            <TextInput
              keyboardType="decimal-pad"
              value={targetWeightKg}
              onChangeText={setTargetWeightKg}
              style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
            />
          </View>
        </View>

        <Text style={[styles.label, { color: theme.muted }]}>Gender</Text>
        <View style={styles.chipRow}>
          {(['male', 'female', 'other'] as Gender[]).map((g) => (
            <Pressable
              key={g}
              onPress={() => setGender(g)}
              style={[styles.chip, { backgroundColor: gender === g ? theme.primary : theme.surface, borderColor: gender === g ? theme.primary : theme.border }]}
            >
              <Text style={[styles.chipText, { color: gender === g ? '#fff' : theme.muted }]}>
                {g.charAt(0).toUpperCase() + g.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { color: theme.muted }]}>Goal</Text>
        <View style={styles.chipRow}>
          {(
            [
              { key: 'lose', label: 'Fat loss' },
              { key: 'maintain', label: 'Maintain' },
              { key: 'gain', label: 'Gain' },
            ] as const
          ).map((g) => (
            <Pressable
              key={g.key}
              onPress={() => setGoal(g.key)}
              style={[styles.chip, { backgroundColor: goal === g.key ? theme.primary : theme.surface, borderColor: goal === g.key ? theme.primary : theme.border }]}
            >
              <Text style={[styles.chipText, { color: goal === g.key ? '#fff' : theme.muted }]}>
                {g.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { color: theme.muted }]}>Activity level</Text>
        <View style={styles.chipRow}>
          {(
            [
              { key: 'sedentary', label: 'Desk' },
              { key: 'light', label: 'Light' },
              { key: 'moderate', label: 'Moderate' },
              { key: 'active', label: 'Active' },
            ] as const
          ).map((a) => (
            <Pressable
              key={a.key}
              onPress={() => setActivityLevel(a.key)}
              style={[styles.chip, { backgroundColor: activityLevel === a.key ? theme.primary : theme.surface, borderColor: activityLevel === a.key ? theme.primary : theme.border }]}
            >
              <Text style={[styles.chipText, { color: activityLevel === a.key ? '#fff' : theme.muted }]}>
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { color: theme.muted }]}>Diet preference</Text>
        <View style={styles.chipRow}>
          {(
            [
              { key: 'veg', label: 'Veg' },
              { key: 'eggetarian', label: 'Egg' },
              { key: 'non_veg', label: 'Non-veg' },
              { key: 'vegan', label: 'Vegan' },
            ] as const
          ).map((d) => (
            <Pressable
              key={d.key}
              onPress={() => setDietPreference(d.key)}
              style={[styles.chip, { backgroundColor: dietPreference === d.key ? theme.primary : theme.surface, borderColor: dietPreference === d.key ? theme.primary : theme.border }]}
            >
              <Text style={[styles.chipText, { color: dietPreference === d.key ? '#fff' : theme.muted }]}>
                {d.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable onPress={handleSave} style={[styles.saveBtn, { backgroundColor: theme.primary }]}>
          <Text style={styles.saveBtnText}>Save &amp; recalculate targets</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 28 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.3 },
  themeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  themeText: { fontSize: 12, fontWeight: '600' },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  accountTitle: { fontSize: 13, fontWeight: '700' },
  eyebrow: { fontSize: 11 },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  signOutText: { fontSize: 12, fontWeight: '600' },
  adminShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
  },
  previewCard: { borderRadius: 20, padding: 18, alignItems: 'center', gap: 4 },
  bigCal: { fontSize: 32, fontWeight: '800' },
  label: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  input: { height: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 14 },
  gridRow: { flexDirection: 'row', gap: 10 },
  gridCol: { flex: 1, gap: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600' },
  saveBtn: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});

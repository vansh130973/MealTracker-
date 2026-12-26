import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Activity, Droplets, Moon, Plus, Scale, Trash2 } from 'lucide-react-native';
import { estimateActivityCalories } from '../rules';
import type { ThemePalette } from '../theme';
import {
  ACTIVITY_PRESETS,
  type ActivityEntry,
  type DailySummary,
  type HealthProfile,
  type SleepQuality,
  type WeightEntry,
} from '../types';

interface TrackersScreenProps {
  profile: HealthProfile;
  summary: DailySummary;
  weeklySeries: Array<{ date: string; dayLabel: string; eaten: number; burned: number; target: number }>;
  weights: WeightEntry[];
  todayActivities: ActivityEntry[];
  theme: ThemePalette;
  onLogWater: (amountMl: number) => void;
  onLogSleep: (hours: number, quality: SleepQuality) => void;
  onLogActivity: (payload: {
    activityType: string;
    name: string;
    durationMin: number;
    caloriesBurned: number;
    stepsAdded: number;
  }) => void;
  onDeleteActivity: (id: string) => void;
  onLogWeight: (weightKg: number, note: string) => void;
}

const SLEEP_OPTIONS: SleepQuality[] = ['poor', 'fair', 'good', 'great'];

export function TrackersScreen({
  profile,
  summary,
  weeklySeries,
  weights,
  todayActivities,
  theme,
  onLogWater,
  onLogSleep,
  onLogActivity,
  onDeleteActivity,
  onLogWeight,
}: TrackersScreenProps) {
  const [waterCustom, setWaterCustom] = useState('300');
  const [sleepHours, setSleepHours] = useState(summary.sleepHours > 0 ? String(summary.sleepHours) : '7.5');
  const [sleepQuality, setSleepQuality] = useState<SleepQuality>(summary.sleepQuality ?? 'good');
  const [weightVal, setWeightVal] = useState(profile.weightKg.toFixed(1));
  const [weightNote, setWeightNote] = useState('');
  const [activityId, setActivityId] = useState(ACTIVITY_PRESETS[0].id);
  const [durationMin, setDurationMin] = useState('30');

  useEffect(() => {
    setWeightVal(profile.weightKg.toFixed(1));
  }, [profile.weightKg]);

  const maxCal = Math.max(
    profile.targets.calories,
    ...weeklySeries.map((d) => d.eaten),
    1
  );
  const hasCalories = weeklySeries.some((d) => d.eaten > 0);
  const preset = ACTIVITY_PRESETS.find((p) => p.id === activityId) ?? ACTIVITY_PRESETS[0];
  const parsedMin = Math.max(1, Math.min(480, Math.round(Number(durationMin) || 30)));
  const estBurn = estimateActivityCalories(preset.met, profile.weightKg, parsedMin);
  const estSteps = preset.stepsPerMin * parsedMin;
  const waterPct = Math.min(100, Math.round((summary.waterMl / Math.max(1, profile.targets.waterMl)) * 100));

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View>
        <Text style={[styles.eyebrow, { color: theme.muted }]}>
          7-day trends · Water, sleep, workouts &amp; weight
        </Text>
        <Text style={[styles.title, { color: theme.text }]}>Trackers &amp; insights</Text>
      </View>

      {/* 7-day Calorie Bars */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Weekly calories</Text>
        <Text style={[styles.eyebrow, { color: theme.muted }]}>
          Target {profile.targets.calories.toLocaleString()} kcal / day
        </Text>
        <View style={styles.barsRow}>
          {weeklySeries.map((d) => {
            const h = Math.max(4, Math.round((d.eaten / maxCal) * 110));
            return (
              <View key={d.date} style={styles.barCol}>
                <Text style={[styles.barNum, { color: theme.subtle }]}>
                  {d.eaten > 0 ? d.eaten : ''}
                </Text>
                <View style={[styles.barTrack, { backgroundColor: theme.divider }]}>
                  <View
                    style={[
                      styles.barFill,
                      { height: h, backgroundColor: d.eaten > 0 ? theme.primary : 'transparent' },
                    ]}
                  />
                </View>
                <Text style={[styles.barDay, { color: theme.muted }]}>{d.dayLabel}</Text>
              </View>
            );
          })}
        </View>
        {!hasCalories && (
          <Text style={[styles.emptyHint, { color: theme.subtle }]}>
            Log meals to populate your 7-day calorie chart.
          </Text>
        )}
      </View>

      {/* Water Tracker */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.rowBetween}>
          <View style={styles.iconTitle}>
            <Droplets size={18} color={theme.water} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>Water tracker</Text>
          </View>
          <Text style={[styles.monoVal, { color: theme.water }]}>
            {summary.waterMl} / {profile.targets.waterMl} ml ({waterPct}%)
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: theme.waterSoft }]}>
          <View style={[styles.progressFill, { width: `${waterPct}%` as never, backgroundColor: theme.water }]} />
        </View>
        <View style={styles.actionRow}>
          {[250, 500].map((ml) => (
            <Pressable
              key={ml}
              onPress={() => onLogWater(ml)}
              style={[styles.softBtn, { backgroundColor: theme.waterSoft }]}
            >
              <Text style={[styles.softBtnText, { color: theme.water }]}>+{ml} ml</Text>
            </Pressable>
          ))}
          <TextInput
            keyboardType="numeric"
            value={waterCustom}
            onChangeText={setWaterCustom}
            style={[styles.smallInput, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
          />
          <Pressable
            onPress={() => onLogWater(Math.max(50, Math.min(2000, Math.round(Number(waterCustom) || 250))))}
            style={[styles.solidBtn, { backgroundColor: theme.water }]}
          >
            <Text style={styles.solidBtnText}>Add</Text>
          </Pressable>
        </View>
      </View>

      {/* Sleep Logger */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.iconTitle}>
          <Moon size={18} color={theme.sleep} />
          <Text style={[styles.cardTitle, { color: theme.text }]}>Log sleep</Text>
        </View>
        <View style={styles.actionRow}>
          <TextInput
            keyboardType="decimal-pad"
            value={sleepHours}
            onChangeText={setSleepHours}
            placeholder="7.5"
            placeholderTextColor={theme.subtle}
            style={[styles.smallInput, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {SLEEP_OPTIONS.map((q) => {
              const active = sleepQuality === q;
              return (
                <Pressable
                  key={q}
                  onPress={() => setSleepQuality(q)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? theme.sleep : theme.surface, borderColor: active ? theme.sleep : theme.border },
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? '#fff' : theme.muted }]}>
                    {q.charAt(0).toUpperCase() + q.slice(1)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
        <Pressable
          onPress={() => {
            const hrs = Math.max(0.5, Math.min(16, Number(sleepHours) || 7));
            onLogSleep(Math.round(hrs * 10) / 10, sleepQuality);
          }}
          style={[styles.fullBtn, { backgroundColor: theme.sleep }]}
        >
          <Text style={styles.solidBtnText}>Save sleep</Text>
        </Pressable>
      </View>

      {/* Weigh-in Logger */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.rowBetween}>
          <View style={styles.iconTitle}>
            <Scale size={18} color={theme.fat} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>Weigh-in</Text>
          </View>
          <Text style={[styles.eyebrow, { color: theme.muted }]}>
            Target {profile.targetWeightKg.toFixed(1)} kg
          </Text>
        </View>
        {weights.length === 0 ? (
          <Text style={[styles.emptyHint, { color: theme.subtle }]}>
            No weigh-ins logged yet. Save your first entry below.
          </Text>
        ) : (
          <View style={styles.weightList}>
            {weights.slice(-5).reverse().map((w) => (
              <View key={w.id} style={[styles.weightRow, { borderBottomColor: theme.divider }]}>
                <Text style={[styles.eyebrow, { color: theme.muted }]}>
                  {w.date}{w.note ? ` · ${w.note}` : ''}
                </Text>
                <Text style={[styles.monoVal, { color: theme.text }]}>{w.weightKg.toFixed(1)} kg</Text>
              </View>
            ))}
          </View>
        )}
        <View style={styles.actionRow}>
          <TextInput
            keyboardType="decimal-pad"
            value={weightVal}
            onChangeText={setWeightVal}
            style={[styles.smallInput, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
          />
          <TextInput
            value={weightNote}
            onChangeText={setWeightNote}
            placeholder="Note (optional)"
            placeholderTextColor={theme.subtle}
            style={[styles.flexInput, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
          />
          <Pressable
            onPress={() => {
              const kg = Math.max(35, Math.min(250, Number(weightVal) || profile.weightKg));
              onLogWeight(Math.round(kg * 10) / 10, weightNote.trim());
              setWeightNote('');
            }}
            style={[styles.solidBtn, { backgroundColor: theme.fat }]}
          >
            <Text style={styles.solidBtnText}>Save kg</Text>
          </Pressable>
        </View>
      </View>

      {/* Activity Logger */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.rowBetween}>
          <View style={styles.iconTitle}>
            <Activity size={18} color={theme.primary} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>Log workout or walk</Text>
          </View>
          <Text style={[styles.eyebrow, { color: theme.primaryText }]}>Est. {estBurn} kcal</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {ACTIVITY_PRESETS.map((p) => {
            const active = p.id === activityId;
            return (
              <Pressable
                key={p.id}
                onPress={() => setActivityId(p.id)}
                style={[
                  styles.chip,
                  { backgroundColor: active ? theme.primary : theme.surface, borderColor: active ? theme.primary : theme.border },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#fff' : theme.muted }]}>
                  {p.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.actionRow}>
          <TextInput
            keyboardType="numeric"
            value={durationMin}
            onChangeText={setDurationMin}
            style={[styles.smallInput, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
          />
          <Text style={[styles.eyebrow, { color: theme.muted }]}>min</Text>
          <Pressable
            onPress={() =>
              onLogActivity({
                activityType: preset.id,
                name: preset.name,
                durationMin: parsedMin,
                caloriesBurned: estBurn,
                stepsAdded: estSteps,
              })
            }
            style={[styles.solidBtn, { backgroundColor: theme.primary, flex: 1, flexDirection: 'row', gap: 6 }]}
          >
            <Plus size={16} color="#fff" />
            <Text style={styles.solidBtnText}>Log activity</Text>
          </Pressable>
        </View>

        {todayActivities.map((act) => (
          <View key={act.id} style={[styles.actRow, { borderTopColor: theme.divider }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.actName, { color: theme.text }]}>{act.name}</Text>
              <Text style={[styles.eyebrow, { color: theme.muted }]}>
                {act.durationMin} min{act.stepsAdded > 0 ? ` · ${act.stepsAdded.toLocaleString()} steps` : ''}
              </Text>
            </View>
            <Text style={[styles.monoVal, { color: theme.primaryText }]}>-{act.caloriesBurned} kcal</Text>
            <Pressable onPress={() => onDeleteActivity(act.id)} style={{ padding: 6 }}>
              <Trash2 size={15} color={theme.subtle} />
            </Pressable>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 28 },
  eyebrow: { fontSize: 12, fontWeight: '500' },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.3, marginTop: 2 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  iconTitle: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  monoVal: { fontSize: 12, fontWeight: '700' },
  barsRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 150, paddingTop: 14 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barNum: { fontSize: 9, height: 12 },
  barTrack: { width: 20, height: 110, borderRadius: 6, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: '100%', borderRadius: 6 },
  barDay: { fontSize: 11, fontWeight: '600' },
  emptyHint: { fontSize: 12, textAlign: 'center', paddingVertical: 4 },
  progressTrack: { height: 9, borderRadius: 99, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  softBtn: { height: 40, paddingHorizontal: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  softBtnText: { fontSize: 12, fontWeight: '700' },
  smallInput: { width: 72, height: 40, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, fontSize: 14, textAlign: 'center' },
  flexInput: { flex: 1, height: 40, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, fontSize: 13 },
  solidBtn: { height: 40, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  fullBtn: { height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  solidBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600' },
  weightList: { gap: 4 },
  weightRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1 },
  actRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, paddingTop: 10 },
  actName: { fontSize: 13, fontWeight: '600' },
});

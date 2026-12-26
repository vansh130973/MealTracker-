import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  Camera,
  ChevronRight,
  Droplets,
  Footprints,
  Moon,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react-native';
import type { ThemePalette } from '../theme';
import {
  MEAL_SLOTS,
  type DailySummary,
  type HealthProfile,
  type MealSlot,
  type NavTab,
} from '../types';

interface HomeScreenProps {
  profile: HealthProfile;
  summary: DailySummary;
  streakDays: number;
  hasWeightLog: boolean;
  theme: ThemePalette;
  onOpenFoodModal: (slot: MealSlot) => void;
  onDeleteMeal: (id: string) => void;
  onQuickWater: (amountMl: number) => void;
  onQuickSteps: (steps: number) => void;
  onNavigate: (tab: NavTab) => void;
}

export function HomeScreen({
  profile,
  summary,
  streakDays,
  hasWeightLog,
  theme,
  onOpenFoodModal,
  onDeleteMeal,
  onQuickWater,
  onQuickSteps,
  onNavigate,
}: HomeScreenProps) {
  const { targets } = profile;
  const radius = 58;
  const stroke = 12;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, summary.eatenCalories / Math.max(1, targets.calories));
  const offset = circumference * (1 - pct);
  const isOver = summary.remainingCalories < 0;

  const waterGlasses = Math.round((summary.waterMl / 250) * 10) / 10;
  const targetGlasses = Math.max(1, Math.round(targets.waterMl / 250));
  const firstName = profile.name.split(' ')[0] || 'there';

  const macros = [
    { label: 'Protein', value: summary.proteinG, target: targets.proteinG, color: theme.primary },
    { label: 'Carbs', value: summary.carbsG, target: targets.carbsG, color: theme.carbs },
    { label: 'Fat', value: summary.fatG, target: targets.fatG, color: theme.fat },
    { label: 'Fiber', value: summary.fiberG, target: targets.fiberG, color: theme.fiber },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.greetingRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: theme.muted }]}>
            {streakDays}-day logging streak
          </Text>
          <Text style={[styles.greeting, { color: theme.text }]}>Good day, {firstName}</Text>
        </View>
        <Pressable
          onPress={() => onNavigate('snap')}
          style={[styles.snapBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
        >
          <Camera size={16} color={theme.primaryText} />
          <Text style={[styles.snapText, { color: theme.text }]}>Snap</Text>
        </Pressable>
      </View>

      {/* Hero Calorie Ring Card */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.ringWrap}>
          <Svg width={150} height={150} viewBox="0 0 150 150">
            <Circle
              cx={75}
              cy={75}
              r={radius}
              stroke={theme.divider}
              strokeWidth={stroke}
              fill="none"
            />
            <Circle
              cx={75}
              cy={75}
              r={radius}
              stroke={isOver ? theme.fat : theme.primary}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              rotation={-90}
              origin="75, 75"
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={[styles.ringNumber, { color: theme.text }]}>
              {Math.abs(summary.remainingCalories).toLocaleString()}
            </Text>
            <Text style={[styles.ringCaption, { color: theme.muted }]}>
              {isOver ? 'kcal over' : 'kcal left'}
            </Text>
          </View>
        </View>

        <View style={[styles.statRow, { borderTopColor: theme.divider }]}>
          <View style={styles.statCell}>
            <Text style={[styles.statVal, { color: theme.text }]}>
              {summary.eatenCalories.toLocaleString()}
            </Text>
            <Text style={[styles.statLbl, { color: theme.muted }]}>Eaten</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={[styles.statVal, { color: theme.text }]}>
              {targets.calories.toLocaleString()}
            </Text>
            <Text style={[styles.statLbl, { color: theme.muted }]}>Budget</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={[styles.statVal, { color: theme.primaryText }]}>
              {summary.burnedCalories.toLocaleString()}
            </Text>
            <Text style={[styles.statLbl, { color: theme.muted }]}>Burned</Text>
          </View>
        </View>

        <View style={styles.macroGrid}>
          {macros.map((m) => {
            const widthPct = `${Math.min(100, Math.round((m.value / Math.max(1, m.target)) * 100))}%`;
            return (
              <View key={m.label} style={styles.macroItem}>
                <View style={styles.macroTop}>
                  <Text style={[styles.macroLabel, { color: theme.text }]}>{m.label}</Text>
                  <Text style={[styles.macroVal, { color: theme.muted }]}>
                    {m.value}/{m.target}g
                  </Text>
                </View>
                <View style={[styles.track, { backgroundColor: theme.divider }]}>
                  <View style={[styles.fill, { width: widthPct as never, backgroundColor: m.color }]} />
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Quick Trackers 2x2 Grid */}
      <View style={styles.grid}>
        <View style={[styles.miniCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.miniTop}>
            <View style={styles.miniTitleRow}>
              <Droplets size={15} color={theme.water} />
              <Text style={[styles.miniLabel, { color: theme.muted }]}>Water</Text>
            </View>
            <Pressable
              onPress={() => onQuickWater(250)}
              style={[styles.miniAction, { backgroundColor: theme.waterSoft }]}
            >
              <Text style={[styles.miniActionText, { color: theme.water }]}>+250ml</Text>
            </Pressable>
          </View>
          <Text style={[styles.miniValue, { color: theme.text }]}>
            {waterGlasses} / {targetGlasses}
          </Text>
          <Text style={[styles.miniSub, { color: theme.subtle }]}>{summary.waterMl} ml logged</Text>
        </View>

        <View style={[styles.miniCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.miniTop}>
            <View style={styles.miniTitleRow}>
              <Footprints size={15} color={theme.primary} />
              <Text style={[styles.miniLabel, { color: theme.muted }]}>Steps</Text>
            </View>
            <Pressable
              onPress={() => onQuickSteps(1000)}
              style={[styles.miniAction, { backgroundColor: theme.primarySoft }]}
            >
              <Text style={[styles.miniActionText, { color: theme.primaryText }]}>+1,000</Text>
            </Pressable>
          </View>
          <Text style={[styles.miniValue, { color: theme.text }]}>
            {summary.steps.toLocaleString()}
          </Text>
          <Text style={[styles.miniSub, { color: theme.subtle }]}>
            Goal {targets.stepsTarget.toLocaleString()}
          </Text>
        </View>

        <Pressable
          onPress={() => onNavigate('trackers')}
          style={[styles.miniCard, { backgroundColor: theme.card, borderColor: theme.border }]}
        >
          <View style={styles.miniTop}>
            <View style={styles.miniTitleRow}>
              <Moon size={15} color={theme.sleep} />
              <Text style={[styles.miniLabel, { color: theme.muted }]}>Sleep</Text>
            </View>
            <ChevronRight size={15} color={theme.subtle} />
          </View>
          <Text style={[styles.miniValue, { color: theme.text }]}>
            {summary.sleepHours > 0 ? `${summary.sleepHours}h` : '—'}
          </Text>
          <Text style={[styles.miniSub, { color: theme.subtle }]}>
            {summary.sleepQuality ? `${summary.sleepQuality} rest` : 'Tap to log sleep'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onNavigate('trackers')}
          style={[styles.miniCard, { backgroundColor: theme.card, borderColor: theme.border }]}
        >
          <View style={styles.miniTop}>
            <View style={styles.miniTitleRow}>
              <Scale size={15} color={theme.fat} />
              <Text style={[styles.miniLabel, { color: theme.muted }]}>Weight</Text>
            </View>
            <ChevronRight size={15} color={theme.subtle} />
          </View>
          <Text style={[styles.miniValue, { color: theme.text }]}>
            {hasWeightLog ? `${profile.weightKg.toFixed(1)} kg` : '—'}
          </Text>
          <Text style={[styles.miniSub, { color: theme.subtle }]}>
            {hasWeightLog ? `Target ${profile.targetWeightKg.toFixed(1)} kg` : 'Tap to log weight'}
          </Text>
        </Pressable>
      </View>

      {/* Meal Diary */}
      <Text style={[styles.sectionTitle, { color: theme.text }]}>Today's meals</Text>
      {MEAL_SLOTS.map((slot) => {
        const data = summary.bySlot[slot.key];
        return (
          <View
            key={slot.key}
            style={[styles.slotCard, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <View style={styles.slotHeader}>
              <View>
                <Text style={[styles.slotTitle, { color: theme.text }]}>{slot.label}</Text>
                <Text style={[styles.slotMeta, { color: theme.muted }]}>
                  {data.calories} kcal · {slot.suggestedRange}
                </Text>
              </View>
              <Pressable
                onPress={() => onOpenFoodModal(slot.key)}
                style={[styles.plusBtn, { backgroundColor: theme.primarySoft }]}
                accessibilityLabel={`Add food to ${slot.label}`}
              >
                <Plus size={18} color={theme.primaryText} />
              </Pressable>
            </View>

            {data.items.length > 0 ? (
              <View style={[styles.itemsList, { borderTopColor: theme.divider }]}>
                {data.items.map((item) => (
                  <View key={item.id} style={styles.mealRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.mealName, { color: theme.text }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={[styles.mealSub, { color: theme.muted }]}>
                        {item.quantity !== 1 ? `${item.quantity} × ` : ''}
                        {item.servingLabel} · P {item.proteinG}g · C {item.carbsG}g
                      </Text>
                    </View>
                    <Text style={[styles.mealKcal, { color: theme.text }]}>{item.calories}</Text>
                    <Pressable onPress={() => onDeleteMeal(item.id)} style={styles.delBtn}>
                      <Trash2 size={15} color={theme.subtle} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.emptySlot, { color: theme.subtle, borderTopColor: theme.divider }]}>
                Nothing logged yet. Tap + to add food.
              </Text>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 28 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  eyebrow: { fontSize: 12, fontWeight: '500' },
  greeting: { fontSize: 24, fontWeight: '800', letterSpacing: -0.3 },
  snapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 40,
  },
  snapText: { fontSize: 13, fontWeight: '700' },
  card: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 16 },
  ringWrap: { alignItems: 'center', justifyContent: 'center' },
  ringCenter: { position: 'absolute', alignItems: 'center' },
  ringNumber: { fontSize: 28, fontWeight: '800' },
  ringCaption: { fontSize: 12, fontWeight: '600' },
  statRow: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 12 },
  statCell: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 15, fontWeight: '700' },
  statLbl: { fontSize: 11, marginTop: 2 },
  macroGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  macroItem: { width: '47%', gap: 6 },
  macroTop: { flexDirection: 'row', justifyContent: 'space-between' },
  macroLabel: { fontSize: 12, fontWeight: '600' },
  macroVal: { fontSize: 11, fontWeight: '600' },
  track: { height: 7, borderRadius: 99, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 99 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  miniCard: { width: '48%', borderRadius: 16, borderWidth: 1, padding: 14, gap: 6 },
  miniTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  miniTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  miniLabel: { fontSize: 12, fontWeight: '600' },
  miniAction: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  miniActionText: { fontSize: 11, fontWeight: '700' },
  miniValue: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  miniSub: { fontSize: 11 },
  sectionTitle: { fontSize: 18, fontWeight: '800', marginTop: 4 },
  slotCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  slotHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slotTitle: { fontSize: 15, fontWeight: '700' },
  slotMeta: { fontSize: 12, marginTop: 1 },
  plusBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  itemsList: { borderTopWidth: 1, paddingTop: 8, gap: 10 },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mealName: { fontSize: 13, fontWeight: '600' },
  mealSub: { fontSize: 11 },
  mealKcal: { fontSize: 13, fontWeight: '700' },
  delBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  emptySlot: { borderTopWidth: 1, paddingTop: 10, fontSize: 12 },
});

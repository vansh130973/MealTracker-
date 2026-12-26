import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, CheckCircle2, ImagePlus, Lock, UploadCloud, X } from 'lucide-react-native';
import { authFetch } from '../firebase';
import type { ThemePalette } from '../theme';
import {
  MEAL_SLOTS,
  type DietPreference,
  type MealSlot,
  type SnapAnalysisResult,
  type SubscriptionStatus,
} from '../types';

interface SnapScreenProps {
  dietPreference: DietPreference;
  subscription: SubscriptionStatus;
  theme: ThemePalette;
  onSaveSnapMeal: (payload: { slot: MealSlot; analysis: SnapAnalysisResult }) => void;
}

export function SnapScreen({ dietPreference, subscription, theme, onSaveSnapMeal }: SnapScreenProps) {
  const [slot, setSlot] = useState<MealSlot>('lunch');
  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp' | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<SnapAnalysisResult | null>(null);

  const pickImage = async (fromCamera: boolean) => {
    setError('');
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!perm.granted) {
      setError(
        fromCamera
          ? 'Camera permission is required to snap a meal photo.'
          : 'Photo library permission is required to choose a meal photo.'
      );
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.7,
          base64: true,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.7,
          base64: true,
        });

    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setImageUri(asset.uri);
    setImageBase64(asset.base64 ?? null);
    const mime =
      asset.mimeType === 'image/png'
        ? 'image/png'
        : asset.mimeType === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg';
    setMimeType(mime);
    setAnalysis(null);
  };

  const clearPhoto = () => {
    setImageUri(null);
    setImageBase64(null);
    setMimeType(null);
  };

  const handleAnalyze = async () => {
    if (!description.trim() && !imageBase64) {
      setError('Take/pick a meal photo or describe what you ate.');
      return;
    }
    setLoading(true);
    setError('');
    setAnalysis(null);
    try {
      const res = await authFetch('/api/ai/snap', {
        method: 'POST',
        body: JSON.stringify({
          text: description.trim() || undefined,
          imageBase64: imageBase64 || undefined,
          mimeType: mimeType || undefined,
          dietPreference,
        }),
      });
      const data = (await res.json()) as { analysis?: SnapAnalysisResult; error?: string };
      if (!res.ok || !data.analysis) {
        setError(
          res.status === 402
            ? 'VitalPlate Pro is required for AI Meal Snap. Upgrade on VitalPlate web to unlock.'
            : data.error || 'Could not analyze this meal. Please try again.'
        );
        return;
      }
      setAnalysis(data.analysis);
    } catch {
      setError('Network error while analyzing meal. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!subscription.isActive) {
    return (
      <ScrollView contentContainerStyle={[styles.container, { flexGrow: 1, justifyContent: 'center' }]}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, alignItems: 'center', padding: 28 }]}>
          <Lock size={28} color={theme.primaryText} />
          <Text style={[styles.title, { color: theme.text, textAlign: 'center', marginTop: 6 }]}>
            AI Meal Snap is Pro
          </Text>
          <Text style={[styles.eyebrow, { color: theme.muted, textAlign: 'center', lineHeight: 19 }]}>
            Upgrade to VitalPlate Pro (₹149/month, ₹699/6 months, or ₹1,199/year) via Razorpay on VitalPlate web to unlock AI Meal Snap and Nutrition Coach across both web and mobile.
          </Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View>
        <Text style={[styles.eyebrow, { color: theme.muted }]}>
          AI Meal Snap · Native camera &amp; text estimator
        </Text>
        <Text style={[styles.title, { color: theme.text }]}>Snap or describe your meal</Text>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        {imageUri ? (
          <View style={styles.previewWrap}>
            <Image source={{ uri: imageUri }} style={styles.preview} />
            <Pressable onPress={clearPhoto} style={styles.removePhoto}>
              <X size={16} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <View style={styles.captureRow}>
            <Pressable
              onPress={() => void pickImage(true)}
              style={[styles.captureBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <Camera size={24} color={theme.primary} />
              <Text style={[styles.captureText, { color: theme.text }]}>Take photo</Text>
            </Pressable>
            <Pressable
              onPress={() => void pickImage(false)}
              style={[styles.captureBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <ImagePlus size={24} color={theme.primary} />
              <Text style={[styles.captureText, { color: theme.text }]}>Choose photo</Text>
            </Pressable>
          </View>
        )}

        <View style={{ gap: 6 }}>
          <Text style={[styles.label, { color: theme.muted }]}>
            Or describe your meal (portions improve accuracy)
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            placeholder="e.g., 2 whole wheat phulka, 1 katori dal tadka, paneer bhurji"
            placeholderTextColor={theme.subtle}
            style={[
              styles.textarea,
              { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
            ]}
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={[styles.label, { color: theme.muted }]}>Save to meal slot</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slotRow}>
            {MEAL_SLOTS.map((m) => {
              const active = slot === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => setSlot(m.key)}
                  style={[
                    styles.slotChip,
                    { backgroundColor: active ? theme.primary : theme.surface, borderColor: active ? theme.primary : theme.border },
                  ]}
                >
                  <Text style={[styles.slotChipText, { color: active ? '#fff' : theme.muted }]}>
                    {m.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {error ? (
          <View style={[styles.errorBox, { backgroundColor: theme.dangerSoft }]}>
            <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
          </View>
        ) : null}

        <Pressable
          disabled={loading}
          onPress={() => void handleAnalyze()}
          style={[styles.analyzeBtn, { backgroundColor: theme.primary, opacity: loading ? 0.7 : 1 }]}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <UploadCloud size={18} color="#fff" />
              <Text style={styles.analyzeText}>Analyze calories &amp; macros</Text>
            </>
          )}
        </Pressable>
      </View>

      {analysis && (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.primary }]}>
          <View style={styles.resHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: theme.primaryText }]}>
                Meal score {analysis.healthScore}/10
              </Text>
              <Text style={[styles.resTitle, { color: theme.text }]}>{analysis.mealTitle}</Text>
              <Text style={[styles.resSub, { color: theme.muted }]}>{analysis.summary}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.resKcal, { color: theme.text }]}>{analysis.totals.calories}</Text>
              <Text style={[styles.eyebrow, { color: theme.muted }]}>kcal</Text>
            </View>
          </View>

          <View style={[styles.macroStrip, { backgroundColor: theme.surface }]}>
            <Text style={[styles.stripText, { color: theme.primaryText }]}>
              P {analysis.totals.proteinG}g
            </Text>
            <Text style={[styles.stripText, { color: theme.carbs }]}>
              C {analysis.totals.carbsG}g
            </Text>
            <Text style={[styles.stripText, { color: theme.fat }]}>
              F {analysis.totals.fatG}g
            </Text>
            <Text style={[styles.stripText, { color: theme.fiber }]}>
              Fiber {analysis.totals.fiberG}g
            </Text>
          </View>

          {analysis.items.map((item, idx) => (
            <View key={`${item.name}-${idx}`} style={[styles.dishRow, { borderTopColor: theme.divider }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.dishName, { color: theme.text }]}>{item.name}</Text>
                <Text style={[styles.dishMeta, { color: theme.muted }]}>{item.servingLabel}</Text>
              </View>
              <Text style={[styles.dishKcal, { color: theme.text }]}>{item.calories} kcal</Text>
            </View>
          ))}

          <Pressable
            onPress={() => {
              onSaveSnapMeal({ slot, analysis });
              setAnalysis(null);
              setDescription('');
              clearPhoto();
            }}
            style={[styles.analyzeBtn, { backgroundColor: theme.text }]}
          >
            <CheckCircle2 size={18} color={theme.card} />
            <Text style={[styles.analyzeText, { color: theme.card }]}>
              Add to {MEAL_SLOTS.find((m) => m.key === slot)?.label}
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 28 },
  eyebrow: { fontSize: 12, fontWeight: '500' },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.3, marginTop: 2 },
  card: { borderRadius: 22, borderWidth: 1, padding: 16, gap: 14 },
  captureRow: { flexDirection: 'row', gap: 10 },
  captureBtn: {
    flex: 1,
    height: 110,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  captureText: { fontSize: 13, fontWeight: '700' },
  previewWrap: { borderRadius: 16, overflow: 'hidden' },
  preview: { width: '100%', height: 220, resizeMode: 'cover' },
  removePhoto: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 12, fontWeight: '600' },
  textarea: {
    minHeight: 84,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  slotRow: { gap: 8 },
  slotChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  slotChipText: { fontSize: 12, fontWeight: '600' },
  errorBox: { borderRadius: 12, padding: 12 },
  errorText: { fontSize: 12, lineHeight: 18 },
  analyzeBtn: {
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  analyzeText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  resHeader: { flexDirection: 'row', gap: 12 },
  resTitle: { fontSize: 19, fontWeight: '800', marginTop: 2 },
  resSub: { fontSize: 12, lineHeight: 18, marginTop: 4 },
  resKcal: { fontSize: 24, fontWeight: '800' },
  macroStrip: { flexDirection: 'row', justifyContent: 'space-around', borderRadius: 12, paddingVertical: 10 },
  stripText: { fontSize: 12, fontWeight: '700' },
  dishRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 10 },
  dishName: { fontSize: 13, fontWeight: '600' },
  dishMeta: { fontSize: 11 },
  dishKcal: { fontSize: 13, fontWeight: '700' },
});

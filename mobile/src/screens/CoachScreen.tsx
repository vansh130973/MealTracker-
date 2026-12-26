import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Lock, MessageCircle, Send } from 'lucide-react-native';
import { authFetch } from '../firebase';
import type { ThemePalette } from '../theme';
import type { CoachMessage, DailySummary, HealthProfile, SubscriptionStatus } from '../types';

interface CoachScreenProps {
  profile: HealthProfile;
  summary: DailySummary;
  messages: CoachMessage[];
  subscription: SubscriptionStatus;
  theme: ThemePalette;
  onAppendExchange: (userContent: string, assistantContent: string) => void;
}

const QUICK_PROMPTS = [
  'Suggest a high-protein dinner that fits my calories left today',
  'Review my macros so far today and give one tip',
  'Give me a light Indian evening snack under 180 kcal',
];

export function CoachScreen({
  profile,
  summary,
  messages,
  subscription,
  theme,
  onAppendExchange,
}: CoachScreenProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<ScrollView | null>(null);

  const contextSummary = [
    `Name: ${profile.name}`,
    `Goal: ${profile.goal}, Diet: ${profile.dietPreference}`,
    `Weight: ${profile.weightKg} kg (target ${profile.targetWeightKg} kg)`,
    `Daily calorie budget: ${profile.targets.calories} kcal`,
    `Eaten today: ${summary.eatenCalories} kcal, Burned: ${summary.burnedCalories} kcal, Remaining: ${summary.remainingCalories} kcal`,
    `Macros: P ${summary.proteinG}/${profile.targets.proteinG}g, C ${summary.carbsG}/${profile.targets.carbsG}g, F ${summary.fatG}/${profile.targets.fatG}g, Fiber ${summary.fiberG}/${profile.targets.fiberG}g`,
    `Water: ${summary.waterMl}/${profile.targets.waterMl} ml, Steps: ${summary.steps}, Sleep: ${summary.sleepHours}h`,
  ].join('\n');

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError('');
    setInput('');
    try {
      const res = await authFetch('/api/ai/coach', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          contextSummary,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setError(
          res.status === 402
            ? 'VitalPlate Pro is required for AI Nutrition Coach. Upgrade on VitalPlate web to unlock.'
            : data.error || 'Could not reach your coach right now.'
        );
        setInput(trimmed);
        return;
      }
      onAppendExchange(trimmed, data.reply);
    } catch {
      setError('Network error while contacting your coach.');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  if (!subscription.isActive) {
    return (
      <View style={[styles.root, { justifyContent: 'center' }]}>
        <View style={[styles.headerCard, { backgroundColor: theme.card, borderColor: theme.border, alignItems: 'center', padding: 28, gap: 10 }]}>
          <Lock size={28} color={theme.primaryText} />
          <Text style={[styles.title, { color: theme.text, textAlign: 'center' }]}>
            AI Nutrition Coach is Pro
          </Text>
          <Text style={[styles.sub, { color: theme.muted, textAlign: 'center', lineHeight: 19 }]}>
            Upgrade to VitalPlate Pro (₹149/month, ₹699/6 months, or ₹1,199/year) via Razorpay on VitalPlate web to unlock AI coaching and Meal Snap across both web and mobile.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
      keyboardVerticalOffset={90}
    >
      <View style={styles.root}>
        <View style={[styles.headerCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Nutrition Coach</Text>
            <Text style={[styles.sub, { color: theme.muted }]}>
              {summary.remainingCalories} kcal left · Protein {summary.proteinG}/{profile.targets.proteinG}g
            </Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.promptsRow}
          style={{ maxHeight: 42 }}
        >
          {QUICK_PROMPTS.map((p) => (
            <Pressable
              key={p}
              disabled={sending}
              onPress={() => void sendMessage(p)}
              style={[styles.promptChip, { backgroundColor: theme.card, borderColor: theme.border }]}
            >
              <Text style={[styles.promptText, { color: theme.text }]}>{p}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={styles.chatArea}
          style={[styles.chatCard, { backgroundColor: theme.card, borderColor: theme.border }]}
        >
          {messages.length === 0 && !sending ? (
            <View style={styles.emptyWrap}>
              <MessageCircle size={32} color={theme.subtle} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>No messages yet</Text>
              <Text style={[styles.emptySub, { color: theme.muted }]}>
                Ask about meal swaps, protein ideas, or pick a prompt above.
              </Text>
            </View>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.bubble,
                    isUser
                      ? { alignSelf: 'flex-end', backgroundColor: theme.primary }
                      : { alignSelf: 'flex-start', backgroundColor: theme.surface },
                  ]}
                >
                  <Text style={[styles.bubbleText, { color: isUser ? '#fff' : theme.text }]}>
                    {msg.content}
                  </Text>
                </View>
              );
            })
          )}
          {sending && (
            <View style={styles.typing}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.sub, { color: theme.muted }]}>Thinking through your daily log...</Text>
            </View>
          )}
        </ScrollView>

        {error ? (
          <View style={[styles.errBox, { backgroundColor: theme.dangerSoft }]}>
            <Text style={[styles.errText, { color: theme.danger }]}>{error}</Text>
          </View>
        ) : null}

        <View style={[styles.inputRow, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask your nutrition coach..."
            placeholderTextColor={theme.subtle}
            style={[styles.input, { color: theme.text }]}
            onSubmitEditing={() => void sendMessage(input)}
          />
          <Pressable
            disabled={sending || !input.trim()}
            onPress={() => void sendMessage(input)}
            style={[styles.sendBtn, { backgroundColor: theme.primary, opacity: sending || !input.trim() ? 0.5 : 1 }]}
          >
            <Send size={17} color="#fff" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 16, gap: 10 },
  headerCard: { borderRadius: 16, borderWidth: 1, padding: 14 },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  promptsRow: { gap: 8, alignItems: 'center' },
  promptChip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  promptText: { fontSize: 12, fontWeight: '500' },
  chatCard: { flex: 1, borderRadius: 18, borderWidth: 1 },
  chatArea: { padding: 14, gap: 10, flexGrow: 1 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 20 },
  emptyTitle: { fontSize: 15, fontWeight: '700' },
  emptySub: { fontSize: 12, textAlign: 'center', lineHeight: 18 },
  bubble: { maxWidth: '84%', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  errBox: { borderRadius: 10, padding: 10 },
  errText: { fontSize: 12 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, padding: 8 },
  input: { flex: 1, fontSize: 14, paddingHorizontal: 8, height: 40 },
  sendBtn: { width: 42, height: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});

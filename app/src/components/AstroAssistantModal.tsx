import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { askAstroAssistant, type SkyContextDto } from "../services/api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  mode?: string;
  followups?: string[];
}

export interface AstroAssistantModalProps {
  visible: boolean;
  onClose: () => void;
  skyContext?: SkyContextDto;
  initialPrompt?: string | null;
}

const DEFAULT_PROMPTS = [
  "How does Betelgeuse compare to our Sun?",
  "What is brightest in my sky right now?",
  "Best deep-sky objects tonight?",
  "Tell me about M42 Orion Nebula",
];

export default function AstroAssistantModal({
  visible,
  onClose,
  skyContext,
  initialPrompt,
}: AstroAssistantModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const lastAutoPromptRef = useRef<string | null>(null);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setLoading(true);

    try {
      const res = await askAstroAssistant(trimmed, skyContext);
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: res.answer,
        mode: res.mode,
        followups: res.suggested_followups,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text: `⚠️ Could not reach the Astronomy Assistant backend (${err?.message || "network error"}). Make sure the FastAPI server is running.`,
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  useEffect(() => {
    if (visible && initialPrompt && initialPrompt !== lastAutoPromptRef.current) {
      lastAutoPromptRef.current = initialPrompt;
      sendQuestion(initialPrompt);
    }
    if (!visible) {
      lastAutoPromptRef.current = null;
    }
  }, [visible, initialPrompt]);

  if (!visible) return null;

  const starCount = skyContext?.visible_stars?.length ?? 0;
  const dsoCount = skyContext?.visible_dsos?.length ?? 0;
  const latestFollowups =
    [...messages].reverse().find((m) => m.role === "assistant" && m.followups?.length)
      ?.followups ?? DEFAULT_PROMPTS;

  return (
    <View style={styles.overlayRoot}>
      <Pressable onPress={onClose} style={styles.backdrop} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.sheet}
      >
        <View style={styles.handleWrap}>
          <View style={styles.handle} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>🔭 Lumina AI Astronomer</Text>
            <Text style={styles.headerSub}>
              Live Sky Context: {starCount} stars • {dsoCount} DSOs above horizon
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Messages Feed */}
        <ScrollView
          ref={scrollRef}
          style={styles.feed}
          contentContainerStyle={styles.feedContent}
          showsVerticalScrollIndicator={false}
        >
          {messages.length === 0 && (
            <View style={styles.welcomeCard}>
              <Text style={styles.welcomeTitle}>Ask me anything about tonight's sky</Text>
              <Text style={styles.welcomeBody}>
                I can recommend Messier & NGC deep-sky objects visible from your GPS location, identify bright stars, and compare stars to our Sun.
              </Text>
            </View>
          )}

          {messages.map((msg) => (
            <View
              key={msg.id}
              style={[
                styles.msgBubble,
                msg.role === "user" ? styles.userBubble : styles.botBubble,
              ]}
            >
              {msg.role === "assistant" && msg.mode && (
                <Text style={styles.modeTag}>
                  {msg.mode === "llm" ? "✨ Gemini AI" : "🔭 Astrophysics Engine"}
                </Text>
              )}
              <Text style={styles.msgText}>{msg.text}</Text>
            </View>
          ))}

          {loading && (
            <View style={[styles.msgBubble, styles.botBubble, styles.loadingRow]}>
              <ActivityIndicator size="small" color="#38bdf8" />
              <Text style={styles.loadingText}>Analyzing celestial catalog…</Text>
            </View>
          )}
        </ScrollView>

        {/* Suggested Follow-up Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsContent}
        >
          {latestFollowups.map((prompt) => (
            <TouchableOpacity
              key={prompt}
              onPress={() => sendQuestion(prompt)}
              style={styles.chip}
              activeOpacity={0.75}
            >
              <Text style={styles.chipText}>{prompt}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Input Bar */}
        <View style={styles.inputRow}>
          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask about stars, constellations, or DSOs…"
            placeholderTextColor="#64748b"
            style={styles.textInput}
            onSubmitEditing={() => sendQuestion(inputText)}
            returnKeyType="send"
          />
          <TouchableOpacity
            onPress={() => sendQuestion(inputText)}
            disabled={loading || !inputText.trim()}
            style={[
              styles.sendBtn,
              (!inputText.trim() || loading) && styles.sendBtnDisabled,
            ]}
          >
            <Text style={styles.sendBtnText}>Send</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 60,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 23, 0.80)",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "82%",
    backgroundColor: "#0b1120",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: "#1e293b",
    overflow: "hidden",
  },
  handleWrap: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 4,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#334155",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#f8fafc",
  },
  headerSub: {
    fontSize: 11,
    color: "#38bdf8",
    marginTop: 2,
    fontWeight: "600",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#1e293b",
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: {
    color: "#94a3b8",
    fontSize: 15,
    fontWeight: "700",
  },
  feed: {
    flex: 1,
  },
  feedContent: {
    padding: 16,
    gap: 10,
  },
  welcomeCard: {
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "#1e293b",
    borderRadius: 14,
    padding: 14,
  },
  welcomeTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#e2e8f0",
    marginBottom: 4,
  },
  welcomeBody: {
    fontSize: 12,
    color: "#94a3b8",
    lineHeight: 18,
  },
  msgBubble: {
    maxWidth: "88%",
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: "#1d4ed8",
  },
  botBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  modeTag: {
    fontSize: 9.5,
    fontWeight: "700",
    color: "#38bdf8",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  msgText: {
    fontSize: 13,
    color: "#f1f5f9",
    lineHeight: 19,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    color: "#94a3b8",
  },
  chipsScroll: {
    maxHeight: 42,
    borderTopWidth: 1,
    borderTopColor: "#1e293b",
  },
  chipsContent: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
    alignItems: "center",
  },
  chip: {
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#334155",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 11,
    color: "#bae6fd",
    fontWeight: "600",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#1e293b",
    backgroundColor: "#090d16",
  },
  textInput: {
    flex: 1,
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "#1e293b",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: "#f8fafc",
    fontSize: 13,
  },
  sendBtn: {
    backgroundColor: "#2563eb",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  sendBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
});

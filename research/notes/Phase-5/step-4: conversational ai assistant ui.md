# Step 4: Conversational AI Assistant UI (`AstroAssistantModal.tsx`) (Completed ✅)

## Objective
Build the conversational AI astronomy companion interface (`AstroAssistantModal.tsx`) and typed HTTP client (`askAstroAssistant` in `app/src/services/api.ts`) so users can ask natural-language questions about stars, Deep-Sky Objects, and live sky conditions, with one-tap suggested prompts and initial target pre-filling.

---

## 1. UI & Interaction Design

```text
AstroAssistantModal (Bottom Sheet Overlay)
 ├── Header ("🔭 Lumina AI Astronomer" + Live Context Badge + Close ✕)
 ├── Scrollable Conversation Feed
 │    ├── Welcome & Live Sky Context Card (visible stars/DSOs count)
 │    ├── User Prompt Bubbles (right-aligned)
 │    └── Assistant Response Bubbles (left-aligned + mode badge + follow-up chips)
 ├── Quick Suggested Prompt Chips ("Compare to Sun", "Best DSOs tonight", etc.)
 └── Input Bar (TextInput + Send Button, KeyboardAvoidingView)
```

---

## 2. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **TypeScript Build** | `npx tsc --noEmit` passes with 0 errors | Clean React Native & Web build |
| **API Client Contract** | `askAstroAssistant` matches `POST /assistant/ask` Pydantic schema | End-to-end type safety |
| **Initial Prompt Pre-fill** | Opening from `StarDetailModal` auto-sends target question | Seamless "Ask AI about this star" UX |

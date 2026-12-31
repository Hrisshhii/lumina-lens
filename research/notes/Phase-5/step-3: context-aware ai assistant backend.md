# Step 3: Context-Aware AI Astronomy Assistant Backend

## Objective
Build a FastAPI conversational astronomy endpoint (`POST /assistant/ask`) powered by `assistant_service.py` that injects the user's **live observed sky context** (observer coordinates, currently visible stars, visible Deep-Sky Objects, and any selected target star/DSO) to answer natural-language astronomy questions and perform **comparative astrophysics** (e.g., *"How does Betelgeuse compare to our Sun?"*).

---

## 1. Architecture & Dual-Mode Reasoning

```text
POST /assistant/ask (question + SkyContext)
       │
       ├──► Build Context-Aware System Prompt
       │     (GPS, Visible Stars, Visible DSOs, Target Object)
       │
       ├──► If GEMINI_API_KEY is set:
       │     └──► Gemini REST API (generateContent)
       │
       └──► Offline / Deterministic Astrophysics Fallback:
             ├── Comparative Solar Engine (Radius, Luminosity, Temp, Mass vs Sun)
             ├── Live Sky Recommender (Brightest visible stars & DSOs right now)
             └── Star & Messier/NGC Knowledge Resolver (star_service + dso_service)
```

---

## 2. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **Comparative Astronomy** | Accurate Sun-vs-star comparisons for Betelgeuse, Sirius, Vega, Rigel, Polaris, etc. | Core Phase 5 comparative astrophysics goal |
| **Live Context Injection** | Recommends brightest stars & DSOs from injected `SkyContext` | Answers *"What's visible right now?"* |
| **Zero-Key Offline Resilience** | Deterministic fallback returns structured, accurate responses without external keys | Reliable on local dev & wilderness offline use |
| **API Validation** | Empty/whitespace questions rejected with HTTP 422; valid requests return 200 | Clean FastAPI/Pydantic contract |

import json
import os
import re
import urllib.request
from typing import Dict, List, Optional, Tuple

from app.models.assistant import AssistantResponse, SkyContext
from app.services.dso_service import DSO_CATALOG_DATA, dso_service

# Astrophysical parameters relative to our Sun (R_sun = 1, L_sun = 1, M_sun = 1, T_sun = 5,778 K)
SOLAR_COMPARISON_PROFILES: Dict[str, dict] = {
    "betelgeuse": {
        "name": "Betelgeuse",
        "hip": 27989,
        "constellation": "Orion",
        "spectral": "M1-2 Ia-ab (Red Supergiant)",
        "radius_solar": "~764x Sun",
        "luminosity_solar": "~126,000x Sun",
        "mass_solar": "~16.5–19x Sun",
        "temp_k": "~3,600 K (vs Sun's 5,778 K)",
        "distance_ly": 548,
        "analogy": "If placed at the center of our Solar System, Betelgeuse's surface would engulf Mercury, Venus, Earth, Mars, and reach toward Jupiter's orbit.",
    },
    "sirius": {
        "name": "Sirius",
        "hip": 32349,
        "constellation": "Canis Major",
        "spectral": "A1V (Main-Sequence Star + White Dwarf companion)",
        "radius_solar": "~1.71x Sun",
        "luminosity_solar": "~25.4x Sun",
        "mass_solar": "~2.06x Sun",
        "temp_k": "~9,940 K (vs Sun's 5,778 K)",
        "distance_ly": 8.6,
        "analogy": "At just 8.6 light-years away, Sirius outshines every other night-sky star and is twice as massive and 25x more luminous than our Sun.",
    },
    "vega": {
        "name": "Vega",
        "hip": 91262,
        "constellation": "Lyra",
        "spectral": "A0Va (Blue-White Main Sequence)",
        "radius_solar": "~2.36x Sun",
        "luminosity_solar": "~40x Sun",
        "mass_solar": "~2.1x Sun",
        "temp_k": "~9,600 K (vs Sun's 5,778 K)",
        "distance_ly": 25.04,
        "analogy": "Vega spins so rapidly (~12.5 hours per rotation) that its equator bulges outward, making its poles hotter than its equator.",
    },
    "rigel": {
        "name": "Rigel",
        "hip": 24436,
        "constellation": "Orion",
        "spectral": "B8Ia (Blue Supergiant)",
        "radius_solar": "~79x Sun",
        "luminosity_solar": "~120,000x Sun",
        "mass_solar": "~21x Sun",
        "temp_k": "~12,100 K (vs Sun's 5,778 K)",
        "distance_ly": 863,
        "analogy": "Though 863 light-years away, Rigel shines with the intensity of 120,000 Suns, making it nearly as bright in our sky as nearby stars.",
    },
    "polaris": {
        "name": "Polaris",
        "hip": 11767,
        "constellation": "Ursa Minor",
        "spectral": "F7Ib (Yellow Supergiant Cepheid)",
        "radius_solar": "~37.5x Sun",
        "luminosity_solar": "~1,260x Sun",
        "mass_solar": "~5.4x Sun",
        "temp_k": "~6,015 K (vs Sun's 5,778 K)",
        "distance_ly": 433,
        "analogy": "Polaris is a triple star system whose primary supergiant pulses every 4 days as a Cepheid variable, serving as Earth's northern celestial anchor.",
    },
    "arcturus": {
        "name": "Arcturus",
        "hip": 69673,
        "constellation": "Boötes",
        "spectral": "K1.5III (Orange Giant)",
        "radius_solar": "~25.4x Sun",
        "luminosity_solar": "~170x Sun",
        "mass_solar": "~1.08x Sun",
        "temp_k": "~4,286 K (vs Sun's 5,778 K)",
        "distance_ly": 36.7,
        "analogy": "Arcturus has nearly the same mass as our Sun, offering a preview of how our Sun will swell into an orange/red giant in ~5 billion years.",
    },
    "aldebaran": {
        "name": "Aldebaran",
        "hip": 21421,
        "constellation": "Taurus",
        "spectral": "K5+III (Orange Giant)",
        "radius_solar": "~44x Sun",
        "luminosity_solar": "~439x Sun",
        "mass_solar": "~1.16x Sun",
        "temp_k": "~3,910 K (vs Sun's 5,778 K)",
        "distance_ly": 65.3,
        "analogy": "Positioned in front of the Hyades cluster, Aldebaran's orange glow comes from a cooler outer envelope 44 times wider than our Sun.",
    },
    "antares": {
        "name": "Antares",
        "hip": 80763,
        "constellation": "Scorpius",
        "spectral": "M1.5Iab (Red Supergiant)",
        "radius_solar": "~680x Sun",
        "luminosity_solar": "~75,900x Sun",
        "mass_solar": "~12x Sun",
        "temp_k": "~3,660 K (vs Sun's 5,778 K)",
        "distance_ly": 550,
        "analogy": "Antares ('Rival of Mars') is a colossal red supergiant nearly 700 times wider than the Sun and destined to end in a core-collapse supernova.",
    },
    "altair": {
        "name": "Altair",
        "hip": 97649,
        "constellation": "Aquila",
        "spectral": "A7V (Main-Sequence Star)",
        "radius_solar": "~1.6–2.0x Sun",
        "luminosity_solar": "~10.6x Sun",
        "mass_solar": "~1.8x Sun",
        "temp_k": "~7,550 K (vs Sun's 5,778 K)",
        "distance_ly": 16.73,
        "analogy": "One of our closest bright neighbors at 16.7 light-years, rotating once every 9 hours — so fast it is noticeably flattened at the poles.",
    },
    "deneb": {
        "name": "Deneb",
        "hip": 100453,
        "constellation": "Cygnus",
        "spectral": "A2Ia (Blue-White Supergiant)",
        "radius_solar": "~203x Sun",
        "luminosity_solar": "~196,000x Sun",
        "mass_solar": "~19x Sun",
        "temp_k": "~8,525 K (vs Sun's 5,778 K)",
        "distance_ly": 2615,
        "analogy": "Deneb is over 2,600 light-years away yet remains one of the brightest stars in summer skies — if at Sirius's distance, it would rival the Full Moon.",
    },
    "alpha centauri": {
        "name": "Alpha Centauri",
        "hip": 71683,
        "constellation": "Centaurus",
        "spectral": "G2V + K1V (Solar-Type Binary)",
        "radius_solar": "~1.22x Sun",
        "luminosity_solar": "~1.52x Sun",
        "mass_solar": "~1.10x Sun",
        "temp_k": "~5,790 K (nearly identical to Sun)",
        "distance_ly": 4.37,
        "analogy": "Alpha Centauri A is practically a twin of our Sun and the closest bright star system to Earth at just 4.37 light-years.",
    },
    "canopus": {
        "name": "Canopus",
        "hip": 30438,
        "constellation": "Carina",
        "spectral": "A9II (Bright Giant)",
        "radius_solar": "~71x Sun",
        "luminosity_solar": "~10,700x Sun",
        "mass_solar": "~8x Sun",
        "temp_k": "~7,400 K (vs Sun's 5,778 K)",
        "distance_ly": 310,
        "analogy": "The second-brightest star in Earth's night sky and a vital spacecraft navigation beacon due to its brightness far from the ecliptic plane.",
    },
}


def build_sky_context_prompt(sky_context: Optional[SkyContext]) -> str:
    if not sky_context:
        return "No live observer sky context was provided."

    parts: List[str] = []
    if sky_context.latitude is not None and sky_context.longitude is not None:
        parts.append(
            f"Observer location: lat {sky_context.latitude:.2f}°, lon {sky_context.longitude:.2f}°."
        )
    if sky_context.target_object:
        parts.append(f"Selected target object: {sky_context.target_object}.")

    if sky_context.visible_stars:
        top_stars = ", ".join(
            f"{s.name} (mag {s.magnitude:.2f}, alt {s.altitude:.1f}°, az {s.azimuth:.1f}°)"
            for s in sky_context.visible_stars[:8]
        )
        parts.append(f"Brightest stars currently above horizon: {top_stars}.")

    if sky_context.visible_dsos:
        top_dsos = ", ".join(
            f"{d.id} {d.name} ({d.object_type}, mag {d.magnitude:.1f})"
            for d in sky_context.visible_dsos[:6]
        )
        parts.append(f"Notable Deep-Sky Objects above horizon: {top_dsos}.")

    return "\n".join(parts)


def _try_gemini_llm(question: str, context_text: str) -> Optional[str]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    system_prompt = (
        "You are Lumina Lens, a concise, scientifically accurate astronomy companion. "
        "Use the live observer sky context below when relevant, and include clear physical "
        "comparisons (luminosity, distance in light-years, size relative to the Sun).\n\n"
        f"{context_text}"
    )

    payload = json.dumps(
        {
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": f"{system_prompt}\n\nUser Question: {question}"}],
                }
            ]
        }
    ).encode("utf-8")

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
    req = urllib.request.Request(
        url, data=payload, headers={"Content-Type": "application/json"}, method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            candidates = data.get("candidates", [])
            if candidates:
                parts = candidates[0].get("content", {}).get("parts", [])
                if parts and "text" in parts[0]:
                    return parts[0]["text"].strip()
    except Exception:
        return None
    return None


def _find_referenced_star(text: str, sky_context: Optional[SkyContext]) -> Optional[dict]:
    lowered = text.lower()
    for key, profile in SOLAR_COMPARISON_PROFILES.items():
        if key in lowered:
            return profile
    if sky_context and sky_context.target_object:
        t_lower = sky_context.target_object.lower()
        for key, profile in SOLAR_COMPARISON_PROFILES.items():
            if key in t_lower:
                return profile
    return None


def _find_referenced_dso(text: str, sky_context: Optional[SkyContext]) -> Optional[dict]:
    lowered = text.lower()
    for item in DSO_CATALOG_DATA:
        if item["name"].lower() in lowered:
            return item
        if re.search(rf"\b{re.escape(item['id'].lower())}\b", lowered):
            return item
    if sky_context and sky_context.target_object:
        t_lower = sky_context.target_object.lower()
        for item in DSO_CATALOG_DATA:
            if item["id"].lower() == t_lower or item["name"].lower() in t_lower:
                return item
    return None


def _format_solar_comparison(profile: dict) -> str:
    return (
        f"**{profile['name']} vs. Our Sun** ({profile['constellation']} • {profile['spectral']})\n"
        f"• **Size (Radius):** {profile['radius_solar']}\n"
        f"• **Luminosity:** {profile['luminosity_solar']}\n"
        f"• **Mass:** {profile['mass_solar']}\n"
        f"• **Surface Temperature:** {profile['temp_k']}\n"
        f"• **Distance:** {profile['distance_ly']} light-years\n\n"
        f"{profile['analogy']}"
    )


def answer_astronomy_question(
    question: str, sky_context: Optional[SkyContext] = None
) -> AssistantResponse:
    context_text = build_sky_context_prompt(sky_context)

    # 1. Try live Gemini LLM if configured
    llm_text = _try_gemini_llm(question, context_text)
    if llm_text:
        return AssistantResponse(
            answer=llm_text,
            mode="llm",
            referenced_objects=[sky_context.target_object] if sky_context and sky_context.target_object else [],
            suggested_followups=[
                "What deep-sky objects are best to view right now?",
                "How does Sirius compare to our Sun?",
            ],
        )

    # 2. Deterministic Context-Aware Astrophysics Engine
    q_lower = question.lower()
    star_profile = _find_referenced_star(question, sky_context)
    dso_item = _find_referenced_dso(question, sky_context)

    # A. Comparative Astronomy ("compare ... to our Sun")
    is_comparison = any(
        kw in q_lower
        for kw in ["compare", "sun", "solar", "bigger", "brighter", "hotter", "mass", "radius", "luminosity"]
    )
    if star_profile and is_comparison:
        return AssistantResponse(
            answer=_format_solar_comparison(star_profile),
            mode="astrophysics_engine",
            referenced_objects=[star_profile["name"], "Sun"],
            suggested_followups=[
                f"Is {star_profile['name']} visible from my location right now?",
                "What deep-sky objects are near Orion?",
            ],
        )

    # B. Specific DSO Query
    if dso_item:
        vis_note = ""
        if sky_context and sky_context.latitude is not None and sky_context.longitude is not None:
            visible_list = dso_service.get_visible_dsos(
                sky_context.latitude, sky_context.longitude, limit=50
            )
            match = next((v for v in visible_list if v.id == dso_item["id"]), None)
            if match:
                vis_note = f"\n\n📍 **Right now from your sky:** Visible at Altitude **{match.altitude}°**, Azimuth **{match.azimuth}°**."
            else:
                vis_note = "\n\n📍 **Right now from your sky:** Currently below the local horizon."

        return AssistantResponse(
            answer=(
                f"**{dso_item['id']} — {dso_item['name']}** ({dso_item['object_type']} in {dso_item['constellation']})\n"
                f"• **Magnitude:** {dso_item['magnitude']} • **Angular Size:** {dso_item['angular_size_arcmin']}'\n"
                f"• **Distance:** {dso_item['distance_ly']:,} light-years\n\n"
                f"{dso_item['description']}{vis_note}"
            ),
            mode="astrophysics_engine",
            referenced_objects=[dso_item["id"], dso_item["name"]],
            suggested_followups=[
                "What other deep-sky objects are visible tonight?",
                "How does Betelgeuse compare to our Sun?",
            ],
        )

    # C. Specific Star Query (general info)
    if star_profile:
        return AssistantResponse(
            answer=_format_solar_comparison(star_profile),
            mode="astrophysics_engine",
            referenced_objects=[star_profile["name"]],
            suggested_followups=[
                f"What constellation is {star_profile['name']} in?",
                "What is the brightest object in my sky right now?",
            ],
        )

    # D. Live Sky / Deep-Sky Recommendations
    wants_dso = any(
        kw in q_lower for kw in ["deep sky", "deep-sky", "dso", "messier", "galaxy", "nebula", "cluster"]
    )
    wants_live = any(
        kw in q_lower for kw in ["tonight", "right now", "visible", "brightest", "best", "above", "sky"]
    )

    if wants_dso:
        dsos = []
        if sky_context and sky_context.visible_dsos:
            dsos = [
                f"• **{d.id} ({d.name})** — {d.object_type} in {d.constellation} (Mag {d.magnitude})"
                for d in sky_context.visible_dsos[:5]
            ]
        elif sky_context and sky_context.latitude is not None and sky_context.longitude is not None:
            vis = dso_service.get_visible_dsos(sky_context.latitude, sky_context.longitude, limit=5)
            dsos = [
                f"• **{d.id} ({d.name})** — {d.object_type} in {d.constellation} (Alt {d.altitude}°, Mag {d.magnitude})"
                for d in vis
            ]
        if dsos:
            return AssistantResponse(
                answer="🌌 **Top Deep-Sky Objects Above Your Horizon Right Now:**\n" + "\n".join(dsos),
                mode="astrophysics_engine",
                referenced_objects=["Messier", "NGC"],
                suggested_followups=[
                    "Tell me about M42 Orion Nebula",
                    "Tell me about M31 Andromeda Galaxy",
                ],
            )

    if wants_live and sky_context and sky_context.visible_stars:
        top = sky_context.visible_stars[:5]
        lines = [
            f"• **{s.name}** (Mag {s.magnitude:.2f}) — Alt {s.altitude:.1f}°, Az {s.azimuth:.1f}°"
            for s in top
        ]
        return AssistantResponse(
            answer="⭐ **Brightest Stars Currently Above Your Horizon:**\n" + "\n".join(lines),
            mode="astrophysics_engine",
            referenced_objects=[s.name for s in top],
            suggested_followups=[
                f"How does {top[0].name} compare to our Sun?" if top[0].name.lower() in SOLAR_COMPARISON_PROFILES else "How does Betelgeuse compare to our Sun?",
                "What deep-sky objects are visible tonight?",
            ],
        )

    # E. General Astronomy Fallback
    return AssistantResponse(
        answer=(
            "🔭 I'm your **Lumina Lens Astronomy Assistant**. I can analyze your live sky, "
            "recommend Messier & NGC deep-sky targets above your horizon, and compare stars to our Sun.\n\n"
            "Try asking:\n"
            "• *\"How does Betelgeuse compare to our Sun?\"*\n"
            "• *\"What's brightest in my sky right now?\"*\n"
            "• *\"Tell me about M42 Orion Nebula\"*"
        ),
        mode="astrophysics_engine",
        referenced_objects=[],
        suggested_followups=[
            "How does Betelgeuse compare to our Sun?",
            "What is brightest in my sky right now?",
            "Best deep-sky objects tonight?",
        ],
    )

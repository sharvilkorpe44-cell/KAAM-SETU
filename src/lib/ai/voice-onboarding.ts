import { generateGeminiJson } from "./gemini-client";
import { resolveLocationCoords } from "../geo";
import type { AppLanguage, TradeType, WorkerAvailability } from "@/types/domain";

export interface VoiceOnboardingExtraction {
  fullName: string;
  trade: TradeType;
  skills: string[];
  experienceYears: number;
  city: string;
  locality: string;
  availability: WorkerAvailability;
  dailyRateInr: number;
  bio: string;
  missingFields: string[];
  followUpQuestion: string;
  readbackSummary: string;
  detectedLanguage: AppLanguage;
  engine: "gemini" | "multilingual-nlp-fallback";
}

const TRADE_KEYWORDS: { trade: TradeType; words: string[]; defaultSkills: string[]; rate: number }[] = [
  {
    trade: "Electrician",
    words: ["electrician", "इलेक्ट्रिशियन", "इलेक्ट्रीशियन", "विज", "बिजली", "wiring", "mcb", "inverter"],
    defaultSkills: ["House Wiring", "MCB Distribution Box", "Fault Repair"],
    rate: 900,
  },
  {
    trade: "Plumber",
    words: ["plumber", "प्लंबर", "नल", "पाईप", "pipe", "leak", "bathroom", "पाणी"],
    defaultSkills: ["Pipe Fitting", "Leak Repair", "Bathroom Plumbing"],
    rate: 850,
  },
  {
    trade: "Mason",
    words: ["mason", "गवंडी", "मिस्त्री", "राजमिस्त्री", "plaster", "brick", "बांधकाम"],
    defaultSkills: ["Brickwork", "Plastering", "Waterproofing"],
    rate: 900,
  },
  {
    trade: "Carpenter",
    words: ["carpenter", "सुतार", "बढ़ई", "wood", "furniture", "modular", "दरवाजा"],
    defaultSkills: ["Furniture Fitting", "Door Alignment", "Modular Cabinets"],
    rate: 950,
  },
  {
    trade: "Painter",
    words: ["painter", "पेंटर", "रंगारी", "रंग", "paint", "putty"],
    defaultSkills: ["Interior Emulsion", "Wall Putty", "Primer & Finish"],
    rate: 800,
  },
  {
    trade: "Welder",
    words: ["welder", "वेल्डर", "लोहार", "fabrication", "grill", "gate"],
    defaultSkills: ["Arc Welding", "Safety Grill", "Gate Fabrication"],
    rate: 950,
  },
  {
    trade: "Tile Setter",
    words: ["tile", "टाइल्स", "फरशी", "granite", "marble"],
    defaultSkills: ["Floor Tiling", "Wall Tiling", "Epoxy Grouting"],
    rate: 900,
  },
  {
    trade: "AC Technician",
    words: ["ac", "एसी", "cooling", "fridge", "refrigerator"],
    defaultSkills: ["Split AC Service", "Gas Refill", "Copper Piping"],
    rate: 850,
  },
];

function detectLanguage(text: string, hint?: AppLanguage): AppLanguage {
  if (/[\u0900-\u097F]/.test(text)) {
    if (/(माझं|मला|आहे|मी|काम|वर्षांचा|पुणे|हडपसर|नाही)/.test(text)) return "mr";
    return "hi";
  }
  return hint || "en";
}

function parseMarathiHindiEnglishDigits(text: string): number {
  const devanagariMap: Record<string, string> = {
    "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
    "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
  };
  const normalized = text.replace(/[०-९]/g, (d) => devanagariMap[d] || d);
  const expMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?|साल|वर्ष|वर्षांचा|वर्षे)/i);
  if (expMatch) return Math.min(40, Math.max(0.5, Number(expMatch[1])));
  const anyNum = normalized.match(/\b(\d{1,2})\b/);
  return anyNum ? Math.min(40, Number(anyNum[1])) : 3;
}

function extractName(text: string): string {
  const patterns = [
    /(?:माझं\s+नाव|माझे\s+नाव)\s+([^\s.,।]+(?:\s+[^\s.,।]+)?)\s*(?:आहे|असून)?/i,
    /(?:मेरा\s+नाम)\s+([^\s.,।]+(?:\s+[^\s.,।]+)?)\s*(?:है)?/i,
    /(?:my\s+name\s+is|i\s+am|this\s+is)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+)?)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const candidate = m[1].trim();
      if (!["a", "an", "the", "from", "working"].includes(candidate.toLowerCase())) {
        return candidate.charAt(0).toUpperCase() + candidate.slice(1);
      }
    }
  }
  return "Rahul Patil";
}

function buildReadback(
  lang: AppLanguage,
  data: Omit<VoiceOnboardingExtraction, "readbackSummary" | "followUpQuestion" | "missingFields" | "engine">
): { readbackSummary: string; followUpQuestion: string } {
  if (lang === "mr") {
    return {
      readbackSummary: `तुमचे नाव ${data.fullName}, व्यवसाय ${data.trade}, अनुभव ${data.experienceYears} वर्षे, ठिकाण ${data.locality}, ${data.city} असे प्रोफाइल तयार केले आहे. कृपया तपासा आणि पुष्टी करा.`,
      followUpQuestion: "तुमचे ठिकाण (उदा. हडपसर, पुणे) आणि कामाचा दर बरोबर आहे का?",
    };
  }
  if (lang === "hi") {
    return {
      readbackSummary: `आपका नाम ${data.fullName}, काम ${data.trade}, अनुभव ${data.experienceYears} वर्ष, और स्थान ${data.locality}, ${data.city} के रूप में प्रोफ़ाइल तैयार है। कृपया पुष्टि करें।`,
      followUpQuestion: "क्या आपका इलाका और दैनिक अपेक्षित दर सही है?",
    };
  }
  return {
    readbackSummary: `Profile ready for ${data.fullName} — ${data.trade} with ${data.experienceYears} years of experience in ${data.locality}, ${data.city}. Please review and confirm.`,
    followUpQuestion: "Would you like to adjust your locality, daily rate, or availability before saving?",
  };
}

export async function runVoiceOnboardingAgent(
  transcript: string,
  preferredLanguage: AppLanguage = "mr"
): Promise<VoiceOnboardingExtraction> {
  const cleanTranscript = transcript.trim();
  const detectedLang = detectLanguage(cleanTranscript, preferredLanguage);

  const geminiRes = await generateGeminiJson<Omit<VoiceOnboardingExtraction, "engine">>(
    `You are KAAM-SETU's Voice Onboarding Agent for Indian skilled workers (Hindi, Marathi, English).
Extract a structured worker profile from this voice transcript:
"""${cleanTranscript}"""

Return strictly valid JSON with keys:
- fullName (string)
- trade (one of: "Electrician","Plumber","Mason","Carpenter","Painter","Welder","Tile Setter","AC Technician","General Construction")
- skills (string array, 3-5 relevant trade skills)
- experienceYears (number)
- city (string, default "Pune" if unspecified)
- locality (string, default "Hadapsar" if unspecified)
- availability ("available" | "busy" | "offline")
- dailyRateInr (number, realistic Indian indicative daily wage 650-1100)
- bio (concise 1-2 sentence English professional bio)
- missingFields (array of field names that were inferred/unspecified)
- followUpQuestion (short friendly confirmation/clarification question in language "${detectedLang}")
- readbackSummary (clear readback summary in language "${detectedLang}" for worker confirmation)
- detectedLanguage ("en" | "hi" | "mr")`
  );

  if (geminiRes?.data?.fullName && geminiRes.data.trade) {
    return {
      ...geminiRes.data,
      engine: "gemini",
    };
  }

  // Deterministic Multilingual NLP Fallback
  const lower = cleanTranscript.toLowerCase();
  const matchedTrade =
    TRADE_KEYWORDS.find((t) => t.words.some((w) => lower.includes(w))) ||
    TRADE_KEYWORDS[0];

  const fullName = extractName(cleanTranscript);
  const experienceYears = parseMarathiHindiEnglishDigits(cleanTranscript);
  const hasExplicitLocation =
    /(pune|पुणे|hadapsar|हडपसर|kothrud|कोथरूड|mumbai|मुंबई|nagpur|नागपूर|delhi|दिल्ली|bengaluru|lucknow)/i.test(
      cleanTranscript
    );
  const loc = resolveLocationCoords(cleanTranscript);

  const missingFields: string[] = [];
  if (!hasExplicitLocation) missingFields.push("locality");
  if (!/(available|उपलब्ध|तैयार|today|आज)/i.test(cleanTranscript)) {
    missingFields.push("availability");
  }

  const baseData = {
    fullName,
    trade: matchedTrade.trade,
    skills: matchedTrade.defaultSkills,
    experienceYears,
    city: loc.city,
    locality: loc.locality,
    availability: "available" as WorkerAvailability,
    dailyRateInr: matchedTrade.rate,
    bio: `${matchedTrade.trade} with ${experienceYears} years of hands-on residential and commercial experience in ${loc.locality}, ${loc.city}.`,
    detectedLanguage: detectedLang,
  };

  const { readbackSummary, followUpQuestion } = buildReadback(detectedLang, baseData);

  return {
    ...baseData,
    missingFields,
    followUpQuestion,
    readbackSummary,
    engine: "multilingual-nlp-fallback",
  };
}

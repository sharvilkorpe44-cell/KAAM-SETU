import { generateGeminiJson } from "./gemini-client";
import { resolveLocationCoords } from "../geo";
import type { TradeType } from "@/types/domain";

export interface SmartJobDraft {
  title: string;
  trade: TradeType;
  requiredSkills: string[];
  city: string;
  locality: string;
  estimatedDuration: string;
  indicativeBudgetMin: number;
  indicativeBudgetMax: number;
  description: string;
  wageDisclaimer: string;
  engine: "gemini" | "smart-parser-fallback";
}

// Clearly labelled indicative wage benchmarks (NOT live market quotes)
const INDICATIVE_WAGE_TABLE: Record<TradeType, { min: number; max: number; skills: string[] }> = {
  Plumber: { min: 650, max: 1100, skills: ["Pipe Fitting", "Leak Repair", "Valve Replacement"] },
  Electrician: { min: 700, max: 1250, skills: ["Wiring", "MCB Box", "Fault Troubleshooting"] },
  Mason: { min: 800, max: 1300, skills: ["Brickwork", "Plastering", "Waterproofing"] },
  Carpenter: { min: 850, max: 1400, skills: ["Wood Joinery", "Hardware Fitting", "Alignment"] },
  Painter: { min: 650, max: 1050, skills: ["Wall Putty", "Emulsion Coat", "Surface Prep"] },
  Welder: { min: 850, max: 1450, skills: ["Arc Welding", "MS Fabrication", "Anchoring"] },
  "Tile Setter": { min: 800, max: 1350, skills: ["Tile Alignment", "Epoxy Grouting", "Leveling"] },
  "AC Technician": { min: 700, max: 1200, skills: ["Split AC Service", "Gas Pressure Check", "Cleaning"] },
  "General Construction": { min: 550, max: 850, skills: ["Site Support", "Material Handling", "Curing"] },
};

export async function runSmartJobAssistant(naturalPrompt: string): Promise<SmartJobDraft> {
  const clean = naturalPrompt.trim();

  const geminiRes = await generateGeminiJson<Omit<SmartJobDraft, "wageDisclaimer" | "engine">>(
    `Convert this customer job requirement into a structured Indian local job posting:
"""${clean}"""

Return strictly valid JSON:
- title (concise 5-9 word title)
- trade (one of: "Electrician","Plumber","Mason","Carpenter","Painter","Welder","Tile Setter","AC Technician","General Construction")
- requiredSkills (array of 3-4 practical skills)
- city (string, e.g. "Pune")
- locality (string, e.g. "Hadapsar")
- estimatedDuration (e.g. "Half day (3-4 hours)" or "1 day")
- indicativeBudgetMin (number in INR, realistic day/task range 550-2000)
- indicativeBudgetMax (number in INR)
- description (clear 2-3 sentence job description)`
  );

  const wageDisclaimer =
    "Indicative benchmark only based on standard reference ranges; final wages are mutually agreed between customer and worker.";

  if (geminiRes?.data?.title && geminiRes.data.trade) {
    return {
      ...geminiRes.data,
      wageDisclaimer,
      engine: "gemini",
    };
  }

  // Deterministic Smart Job Parser Fallback
  const lower = clean.toLowerCase();
  let trade: TradeType = "Plumber";
  if (/(electric|wire|mcb|switch|fan|light|inverter|इलेक्ट्रिशियन)/.test(lower)) trade = "Electrician";
  else if (/(plumb|pipe|leak|tap|bathroom|sink|tank|प्लंबर)/.test(lower)) trade = "Plumber";
  else if (/(mason|brick|plaster|wall|crack|waterproof|गवंडी)/.test(lower)) trade = "Mason";
  else if (/(carpenter|wood|door|cupboard|kitchen|hinge|सुतार)/.test(lower)) trade = "Carpenter";
  else if (/(paint|putty|emulsion|whitewash|रंग)/.test(lower)) trade = "Painter";
  else if (/(weld|grill|gate|steel|iron|वेल्डर)/.test(lower)) trade = "Welder";
  else if (/(tile|grout|granite|marble|floor)/.test(lower)) trade = "Tile Setter";
  else if (/(ac|air condition|cooling|gas|split)/.test(lower)) trade = "AC Technician";

  const loc = resolveLocationCoords(clean);
  const wage = INDICATIVE_WAGE_TABLE[trade];
  const isUrgentOrSmall = /(leak|tap|repair|fix|switch|fan|service)/.test(lower);

  const title = isUrgentOrSmall
    ? `${trade} Needed for ${clean.slice(0, 42).replace(/[.?!]+$/, "")}`
    : `${trade} Work in ${loc.locality}, ${loc.city}`;

  return {
    title: title.length > 68 ? `${trade} Service in ${loc.locality}` : title,
    trade,
    requiredSkills: wage.skills,
    city: loc.city,
    locality: loc.locality,
    estimatedDuration: isUrgentOrSmall ? "Half day (3-5 hours)" : "1-2 days",
    indicativeBudgetMin: wage.min,
    indicativeBudgetMax: wage.max,
    description: `Looking for a skilled ${trade.toLowerCase()} near ${loc.locality}, ${loc.city}. Requirement details: "${clean}". Please bring standard trade tools; site inspection and materials will be discussed transparently.`,
    wageDisclaimer,
    engine: "smart-parser-fallback",
  };
}

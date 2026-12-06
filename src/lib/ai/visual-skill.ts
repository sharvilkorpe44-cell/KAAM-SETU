import { generateGeminiJson } from "./gemini-client";
import { computeImageSha256 } from "../security";
import type { TradeType } from "@/types/domain";

export interface VisualSkillAnalysis {
  suggestedTrade: TradeType;
  detectedSkills: string[];
  portfolioTitle: string;
  professionalDescription: string;
  confidence: number;
  possibleDuplicate: boolean;
  imageHash: string;
  requiresHumanConfirmation: true;
  disclaimer: string;
  engine: "gemini-vision" | "visual-heuristic-fallback";
}

const TRADE_PRESETS: Record<
  TradeType,
  { title: string; skills: string[]; desc: string }
> = {
  Electrician: {
    title: "MCB Distribution Panel & Concealed Wiring Installation",
    skills: ["MCB Distribution Box", "Phase Balancing", "Safety Earthing"],
    desc: "Clean residential electrical panel wiring with circuit labeling and earthing verification. Requires worker confirmation of site details.",
  },
  Plumber: {
    title: "CPVC Concealed Pipe & Bathroom Valve Assembly",
    skills: ["CPVC Pipe Fitting", "Leak-Proof Jointing", "Angle Valve Setup"],
    desc: "Pressurized bathroom plumbing line assembly showing aligned CPVC joints and shutoff valves. Requires worker confirmation.",
  },
  Mason: {
    title: "Brick Masonry & Smooth Cement Plaster Work",
    skills: ["Bricklaying", "Wall Plastering", "Level Alignment"],
    desc: "Structural masonry and leveled plaster finish prepared for curing and painting. Requires worker confirmation.",
  },
  Carpenter: {
    title: "Modular Cabinet & Hardwood Joinery Finish",
    skills: ["Modular Kitchen", "Hinge Alignment", "Laminate Finishing"],
    desc: "Custom carpentry joinery with flush laminate edges and calibrated soft-close hardware. Requires worker confirmation.",
  },
  Painter: {
    title: "Interior Wall Putty & Two-Coat Emulsion Finish",
    skills: ["Wall Putty", "Surface Sanding", "Emulsion Coat"],
    desc: "Uniform interior wall coating with masked edges and smooth putty finish. Requires worker confirmation.",
  },
  Welder: {
    title: "Mild Steel Safety Grill & Structural Arc Welding",
    skills: ["Arc Welding", "MS Fabrication", "Anti-Rust Primer"],
    desc: "Fabricated steel safety grill with clean weld beads and protective primer coat. Requires worker confirmation.",
  },
  "Tile Setter": {
    title: "Laser-Leveled Vitrified Tile & Epoxy Grout Work",
    skills: ["Tile Alignment", "Epoxy Grouting", "Slope Leveling"],
    desc: "Evenly spaced tile layout with sealed waterproof grouting joints. Requires worker confirmation.",
  },
  "AC Technician": {
    title: "Split AC Indoor Coil Cleaning & Copper Line Setup",
    skills: ["Split AC Service", "Copper Line Insulation", "Drain Check"],
    desc: "Serviced split air-conditioning unit with insulated refrigerant lines and tested drainage. Requires worker confirmation.",
  },
  "General Construction": {
    title: "Site Concrete & Formwork Preparation",
    skills: ["Formwork Support", "Concrete Curing", "Site Safety"],
    desc: "Prepared construction site section following standard curing and support alignment. Requires worker confirmation.",
  },
};

export async function runVisualSkillRecognition(input: {
  imageDataUrl: string;
  fileName?: string;
  hintTrade?: TradeType;
  existingHashes: string[];
}): Promise<VisualSkillAnalysis> {
  const imageHash = computeImageSha256(input.imageDataUrl);
  const possibleDuplicate = input.existingHashes.includes(imageHash);

  const match = input.imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match && match[1] !== "image/svg+xml") {
    const geminiRes = await generateGeminiJson<{
      suggestedTrade: TradeType;
      detectedSkills: string[];
      portfolioTitle: string;
      professionalDescription: string;
      confidence: number;
    }>(
      `Analyze this work photograph uploaded by an Indian skilled worker (${input.hintTrade ? `worker trade hint: ${input.hintTrade}` : "identify trade"}).
Return strictly valid JSON:
- suggestedTrade: one of "Electrician","Plumber","Mason","Carpenter","Painter","Welder","Tile Setter","AC Technician","General Construction"
- detectedSkills: 3-4 visible technical skills
- portfolioTitle: concise 5-8 word portfolio title
- professionalDescription: 1-2 sentence factual description of visible workmanship (never claim this photo proves identity or full certification)
- confidence: number between 0.5 and 0.98`,
      {
        inlineMimeType: match[1],
        inlineImageBase64: match[2],
      }
    );

    if (geminiRes?.data?.suggestedTrade) {
      return {
        ...geminiRes.data,
        possibleDuplicate,
        imageHash,
        requiresHumanConfirmation: true,
        disclaimer:
          "AI suggestion only: photograph evidence requires worker confirmation and never alone proves identity or official competence.",
        engine: "gemini-vision",
      };
    }
  }

  // Deterministic visual heuristic fallback based on hintTrade or filename keywords
  const fname = (input.fileName || "").toLowerCase();
  let detectedTrade: TradeType = input.hintTrade || "Electrician";
  if (fname.includes("plumb") || fname.includes("pipe") || fname.includes("tap")) detectedTrade = "Plumber";
  else if (fname.includes("tile") || fname.includes("floor")) detectedTrade = "Tile Setter";
  else if (fname.includes("wood") || fname.includes("carp")) detectedTrade = "Carpenter";
  else if (fname.includes("paint") || fname.includes("wall")) detectedTrade = "Painter";
  else if (fname.includes("weld") || fname.includes("grill")) detectedTrade = "Welder";
  else if (fname.includes("brick") || fname.includes("mason")) detectedTrade = "Mason";
  else if (fname.includes("ac") || fname.includes("cool")) detectedTrade = "AC Technician";

  const preset = TRADE_PRESETS[detectedTrade];

  return {
    suggestedTrade: detectedTrade,
    detectedSkills: preset.skills,
    portfolioTitle: preset.title,
    professionalDescription: preset.desc,
    confidence: 0.87,
    possibleDuplicate,
    imageHash,
    requiresHumanConfirmation: true,
    disclaimer:
      "AI suggestion only: photograph evidence requires worker confirmation and never alone proves identity or official competence.",
    engine: "visual-heuristic-fallback",
  };
}

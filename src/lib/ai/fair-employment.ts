import type { AppLanguage, JobPosting } from "@/types/domain";

export interface FairEmploymentBrief {
  language: AppLanguage;
  headline: string;
  responsibilities: string;
  paymentTerms: string;
  expectedDuration: string;
  workConditions: string;
  safetyRequirements: string;
  disputeResolution: string;
  workerRightsReminder: string;
}

export function generateFairEmploymentBrief(
  job: JobPosting,
  language: AppLanguage = "en"
): FairEmploymentBrief {
  if (language === "mr") {
    return {
      language: "mr",
      headline: `कामाचा पारदर्शक करार सारांश — ${job.title}`,
      responsibilities: `काम: ${job.trade} (${job.requiredSkills.join(", ")}). ठिकाण: ${job.locality}, ${job.city}.`,
      paymentTerms: `अंदाजे मोबदला: ₹${job.indicativeBudgetMin}–₹${job.indicativeBudgetMax}. ${job.paymentTerms}`,
      expectedDuration: `अपेक्षित कालावधी: ${job.estimatedDuration}. अतिरिक्त कामासाठी वेगळा मोबदला ठरवावा.`,
      workConditions: "पिण्याचे स्वच्छ पाणी, विश्रांतीची वेळ आणि कामाच्या ठिकाणी सुरक्षित प्रवेश ग्राहकाने द्यावा.",
      safetyRequirements: job.safetyNotes || "कामापूर्वी वीज/पाणी पुरवठा बंद असल्याची खात्री करा आणि सुरक्षा साधने वापरा.",
      disputeResolution: "कोणत्याही वादात KAAM-SETU हेल्प डेस्कद्वारे मध्यस्थी व दोन्ही पक्षांची नोंद तपासली जाईल.",
      workerRightsReminder: "काम सुरू करण्यापूर्वी एकूण मोबदला आणि पेमेंटची वेळ स्पष्टपणे मान्य करा.",
    };
  }

  if (language === "hi") {
    return {
      language: "hi",
      headline: `निष्पक्ष रोजगार समझौता सारांश — ${job.title}`,
      responsibilities: `कार्य प्रकार: ${job.trade} (${job.requiredSkills.join(", ")})। स्थान: ${job.locality}, ${job.city}।`,
      paymentTerms: `अनुमानित भुगतान: ₹${job.indicativeBudgetMin}–₹${job.indicativeBudgetMax}। ${job.paymentTerms}`,
      expectedDuration: `अनुमानित समय: ${job.estimatedDuration}। अतिरिक्त कार्य के लिए अलग सहमति आवश्यक है।`,
      workConditions: "कार्यस्थल पर पीने का साफ पानी, उचित विश्राम और सुरक्षित कार्य वातावरण मिलना चाहिए।",
      safetyRequirements: job.safetyNotes || "काम शुरू करने से पहले बिजली/पानी कनेक्शन सुरक्षित रूप से बंद करें।",
      disputeResolution: "किसी भी विवाद की स्थिति में KAAM-SETU मध्यस्थता और लॉग की गई शर्तों के आधार पर सहायता करता है।",
      workerRightsReminder: "काम शुरू करने से पहले भुगतान की राशि और समय दोनों पक्ष स्पष्ट कर लें।",
    };
  }

  return {
    language: "en",
    headline: `Fair Employment Agreement Summary — ${job.title}`,
    responsibilities: `Scope: ${job.trade} covering ${job.requiredSkills.join(", ")} at ${job.locality}, ${job.city}.`,
    paymentTerms: `Indicative range: ₹${job.indicativeBudgetMin}–₹${job.indicativeBudgetMax}. ${job.paymentTerms}`,
    expectedDuration: `Estimated duration: ${job.estimatedDuration}. Any extra scope requires mutual revised agreement.`,
    workConditions: "Clean drinking water, reasonable rest breaks, and respectful site access must be ensured.",
    safetyRequirements: job.safetyNotes || "Ensure electrical/water isolation and standard protective gear before starting.",
    disputeResolution:
      "If any payment or scope disagreement occurs, either party may log a ticket with KAAM-SETU Trust Ops for mediation.",
    workerRightsReminder:
      "Both worker and customer confirm completion in-app before final review unlocking.",
  };
}

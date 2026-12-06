import type {
  AppLanguage,
  PortfolioItem,
  VerifiedReview,
  WorkerProfile,
} from "@/types/domain";

export interface StructuredWorkResume {
  language: AppLanguage;
  heading: string;
  subHeading: string;
  passportCode: string;
  summary: string;
  skills: string[];
  experienceLine: string;
  trustScoreLine: string;
  verifiedEvidence: { title: string; trade: string; confirmed: boolean }[];
  verifiedReviews: { customerName: string; rating: number; comment: string }[];
  disclaimer: string;
}

export function generateMultilingualResumeData(
  worker: WorkerProfile,
  portfolio: PortfolioItem[],
  reviews: VerifiedReview[],
  language: AppLanguage = "en"
): StructuredWorkResume {
  const confirmedPortfolio = portfolio.filter((p) => p.status !== "flagged");
  const workerReviews = reviews.filter((r) => r.workerId === worker.id);

  if (language === "mr") {
    return {
      language: "mr",
      heading: `${worker.fullName} — डिजिटल कार्य बायोडेटा`,
      subHeading: `${worker.trade} • ${worker.locality}, ${worker.city}`,
      passportCode: worker.passportCode,
      summary: `${worker.fullName} हे ${worker.experienceYears} वर्षांचा अनुभव असलेले कुशल ${worker.trade} आहेत. KAAM-SETU वर ${worker.completedJobsCount} कामे पूर्ण केली आहेत.`,
      skills: worker.skills,
      experienceLine: `अनुभव: ${worker.experienceYears} वर्षे | अंदाजे दैनिक दर: ₹${worker.dailyRateInr}`,
      trustScoreLine: `KAAM-SETU ट्रस्ट स्कोर: ${worker.trustScore}/100 | सरासरी रेटिंग: ${worker.ratingAvg.toFixed(1)}/5`,
      verifiedEvidence: confirmedPortfolio.map((p) => ({
        title: p.title,
        trade: p.trade,
        confirmed: p.humanConfirmed,
      })),
      verifiedReviews: workerReviews.map((r) => ({
        customerName: r.customerName,
        rating: r.rating,
        comment: r.comment,
      })),
      disclaimer:
        "हे डिजिटल कार्य ओळखपत्र KAAM-SETU प्लॅटफॉर्मवरील सत्यापित कामाच्या नोंदींवर आधारित आहे (शासकीय ओळखपत्र नाही).",
    };
  }

  if (language === "hi") {
    return {
      language: "hi",
      heading: `${worker.fullName} — डिजिटल कार्य रिज्यूमे`,
      subHeading: `${worker.trade} • ${worker.locality}, ${worker.city}`,
      passportCode: worker.passportCode,
      summary: `${worker.fullName} को ${worker.trade} के रूप में ${worker.experienceYears} वर्षों का व्यावहारिक अनुभव है। KAAM-SETU पर ${worker.completedJobsCount} सत्यापित कार्य पूर्ण किए हैं।`,
      skills: worker.skills,
      experienceLine: `अनुभव: ${worker.experienceYears} वर्ष | अपेक्षित दैनिक दर: ₹${worker.dailyRateInr}`,
      trustScoreLine: `KAAM-SETU ट्रस्ट स्कोर: ${worker.trustScore}/100 | ग्राहक रेटिंग: ${worker.ratingAvg.toFixed(1)}/5`,
      verifiedEvidence: confirmedPortfolio.map((p) => ({
        title: p.title,
        trade: p.trade,
        confirmed: p.humanConfirmed,
      })),
      verifiedReviews: workerReviews.map((r) => ({
        customerName: r.customerName,
        rating: r.rating,
        comment: r.comment,
      })),
      disclaimer:
        "यह कार्य रिज्यूमे KAAM-SETU प्लेटफॉर्म के सत्यापित रिकॉर्ड पर आधारित है (आधिकारिक सरकारी पहचान नहीं)।",
    };
  }

  return {
    language: "en",
    heading: `${worker.fullName} — Verified Work Resume`,
    subHeading: `${worker.trade} • ${worker.locality}, ${worker.city}`,
    passportCode: worker.passportCode,
    summary: worker.bio,
    skills: worker.skills,
    experienceLine: `Experience: ${worker.experienceYears} years | Indicative Daily Rate: ₹${worker.dailyRateInr}`,
    trustScoreLine: `KAAM-SETU Trust Score: ${worker.trustScore}/100 | Rating: ${worker.ratingAvg.toFixed(1)}/5 (${worker.ratingCount} verified reviews)`,
    verifiedEvidence: confirmedPortfolio.map((p) => ({
      title: p.title,
      trade: p.trade,
      confirmed: p.humanConfirmed,
    })),
    verifiedReviews: workerReviews.map((r) => ({
      customerName: r.customerName,
      rating: r.rating,
      comment: r.comment,
    })),
    disclaimer:
      "Generated from KAAM-SETU verified work records & signed Work Passport (simulated eKYC demo credential).",
  };
}

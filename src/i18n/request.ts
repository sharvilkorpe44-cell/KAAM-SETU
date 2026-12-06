import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import type { AppLanguage } from "@/types/domain";

const SUPPORTED: AppLanguage[] = ["en", "hi", "mr"];

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const raw = cookieStore.get("kaam_setu_lang")?.value as AppLanguage | undefined;
  const locale: AppLanguage = raw && SUPPORTED.includes(raw) ? raw : "en";

  const messages = (await import(`../messages/${locale}.json`)).default;
  return {
    locale,
    messages,
  };
});

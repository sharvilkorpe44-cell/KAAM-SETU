import { expect, test } from "@playwright/test";

test("KAAM-SETU E2E Demo Flow: Voice Onboarding -> Passport QR -> Discovery -> Pipeline", async ({
  page,
}) => {
  // 1. Open Landing Page
  await page.goto("/");
  await expect(page.getByText("KAAM-SETU")).toBeVisible();

  // 2. Voice Onboarding in Marathi
  await page.goto("/worker/voice-onboarding");
  await page.getByRole("button", { name: /Convert Voice to Worker Profile/i }).click();
  await expect(page.getByText(/Review & Confirm Generated Profile/i)).toBeVisible();
  await page.getByRole("button", { name: /Confirm Profile & Generate QR Work Passport/i }).click();

  // 3. Landed on Work Passport & verify live QR page
  await page.waitForURL(/\/worker\/passport/);
  await expect(page.getByText("Digital Work Passport")).toBeVisible();
  await page.getByRole("link", { name: /Open Live Verifier/i }).click();
  await page.waitForURL(/\/verify\//);
  await expect(page.getByText(/Valid & Active Work Passport/i)).toBeVisible();

  // 4. Discover plumber near Hadapsar
  await page.goto("/discover?trade=Plumber&location=Hadapsar");
  await expect(page.getByText("Ramesh Jadhav")).toBeVisible();

  // 5. Impact Analytics
  await page.goto("/impact");
  await expect(page.getByText(/Social Impact & Workforce Analytics/i)).toBeVisible();
});

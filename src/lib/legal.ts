import { z } from "zod";

export const TERMS_VERSION = "2026-11-17";
export const PRIVACY_VERSION = "2026-11-17";
export const agreementFields = {
  acceptTerms: z.literal(true, { error: "Agree to the Terms of Service and acknowledge the Privacy Policy to create an account." }),
  termsVersion: z.literal(TERMS_VERSION, { error: "The terms have changed. Reload the registration page and review them again." }),
  privacyVersion: z.literal(PRIVACY_VERSION, { error: "The privacy notice has changed. Reload the registration page and review it again." }),
};

import { initializeApp } from "firebase-admin/app";
import { onCall } from "firebase-functions/v2/https";
import { handleModerationAction } from "./moderation.js";

initializeApp();

export const moderateMarketplace = onCall({ region: "us-central1" }, async (request) => {
  await handleModerationAction(request.auth?.uid, request.data);
  return { ok: true };
});

import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { handleModerationAction } from "../src/moderation.js";

const app = initializeApp({ projectId: "demo-the-scene" }, `moderation-tests-${randomUUID()}`);
const firestore = getFirestore(app);

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Moderation tests must run against the Firestore emulator.");
  }
});

afterAll(async () => {
  await deleteApp(app);
});

describe("moderation callable handler", () => {
  it("requires an authenticated caller", async () => {
    await expect(handleModerationAction(undefined, {}, firestore)).rejects.toMatchObject({
      code: "unauthenticated",
    });
  });

  it("denies non-admin users without changing the target", async () => {
    const listingId = randomUUID();
    await firestore.collection("listings").doc(listingId).set({ status: "pending" });

    await expect(
      handleModerationAction(`member:${randomUUID()}`, {
        action: "review",
        kind: "listings",
        id: listingId,
        status: "approved",
      }, firestore),
    ).rejects.toMatchObject({ code: "permission-denied" });

    expect((await firestore.collection("listings").doc(listingId).get()).data()?.status).toBe("pending");
  });

  it("rejects malformed or extra input fields", async () => {
    const adminId = `admin:${randomUUID()}`;
    await firestore.collection("admins").doc(adminId).set({ seeded: true });

    await expect(
      handleModerationAction(adminId, {
        action: "review",
        kind: "listings",
        id: "listing",
        status: "approved",
        ownerId: "attacker",
      }, firestore),
    ).rejects.toMatchObject({ code: "invalid-argument" });

    await expect(
      handleModerationAction(adminId, {
        action: "dismissReport",
        reportId: "../other",
      }, firestore),
    ).rejects.toMatchObject({ code: "invalid-argument" });
  });

  it("reviews pending items and records the administrator in an audit event", async () => {
    const adminId = `admin:${randomUUID()}`;
    const listingId = randomUUID();
    await firestore.collection("admins").doc(adminId).set({ seeded: true });
    await firestore.collection("listings").doc(listingId).set({ status: "pending" });

    await handleModerationAction(adminId, {
      action: "review",
      kind: "listings",
      id: listingId,
      status: "approved",
    }, firestore);

    const listing = (await firestore.collection("listings").doc(listingId).get()).data();
    expect(listing).toMatchObject({ status: "approved", reviewedBy: adminId });
    expect(listing?.reviewedAt.toDate()).toBeInstanceOf(Date);
    const audit = await firestore.collection("adminAuditLogs").where("targetId", "==", listingId).get();
    expect(audit.docs).toHaveLength(1);
    expect(audit.docs[0]?.data()).toMatchObject({
      actorId: adminId,
      action: "review_listings",
      targetCollection: "listings",
      targetId: listingId,
    });
  });

  it("does not allow a second review after an item leaves pending status", async () => {
    const adminId = `admin:${randomUUID()}`;
    const businessId = randomUUID();
    await firestore.collection("admins").doc(adminId).set({ seeded: true });
    await firestore.collection("businesses").doc(businessId).set({ status: "rejected" });

    await expect(
      handleModerationAction(adminId, {
        action: "review",
        kind: "businesses",
        id: businessId,
        status: "approved",
      }, firestore),
    ).rejects.toMatchObject({ code: "failed-precondition" });

    expect(await firestore.collection("adminAuditLogs").where("targetId", "==", businessId).get().then((result) => result.empty)).toBe(true);
  });

  it("dismisses a report and retains an audit event", async () => {
    const adminId = `admin:${randomUUID()}`;
    const reportId = randomUUID();
    await firestore.collection("admins").doc(adminId).set({ seeded: true });
    await firestore.collection("reports").doc(reportId).set({ targetType: "listing", reason: "spam" });

    await handleModerationAction(adminId, { action: "dismissReport", reportId }, firestore);

    expect((await firestore.collection("reports").doc(reportId).get()).exists).toBe(false);
    const audit = await firestore.collection("adminAuditLogs").where("targetId", "==", reportId).get();
    expect(audit.docs).toHaveLength(1);
    expect(audit.docs[0]?.data()).toMatchObject({
      actorId: adminId,
      action: "dismissReport",
      targetCollection: "reports",
      targetId: reportId,
    });
  });
});

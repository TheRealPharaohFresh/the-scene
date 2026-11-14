import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";

type ReviewKind = "businesses" | "listings";
type ReviewStatus = "approved" | "rejected";

type ModerationAction =
  | { action: "review"; kind: ReviewKind; id: string; status: ReviewStatus }
  | { action: "dismissReport"; reportId: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validDocumentId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 128 && !value.includes("/");
}

function hasExactKeys(data: Record<string, unknown>, keys: string[]) {
  return Object.keys(data).length === keys.length && keys.every((key) => key in data);
}

function parseAction(data: unknown): ModerationAction {
  if (!isRecord(data) || typeof data.action !== "string") {
    throw new HttpsError("invalid-argument", "A moderation action is required.");
  }

  if (
    data.action === "review"
    && hasExactKeys(data, ["action", "kind", "id", "status"])
    && (data.kind === "businesses" || data.kind === "listings")
    && validDocumentId(data.id)
    && (data.status === "approved" || data.status === "rejected")
  ) {
    return { action: "review", kind: data.kind, id: data.id, status: data.status };
  }

  if (
    data.action === "dismissReport"
    && hasExactKeys(data, ["action", "reportId"])
    && validDocumentId(data.reportId)
  ) {
    return { action: "dismissReport", reportId: data.reportId };
  }

  throw new HttpsError("invalid-argument", "The moderation request is invalid.");
}

export async function handleModerationAction(
  uid: string | undefined,
  data: unknown,
  firestore: Firestore = getFirestore(),
): Promise<void> {
  if (!uid) throw new HttpsError("unauthenticated", "Sign in to perform this action.");

  const action = parseAction(data);
  const adminRef = firestore.collection("admins").doc(uid);
  const auditRef = firestore.collection("adminAuditLogs").doc();
  const audit = {
    actorId: uid,
    action: action.action === "review" ? `review_${action.kind}` : action.action,
    targetId: action.action === "review" ? action.id : action.reportId,
    targetCollection: action.action === "review" ? action.kind : "reports",
    createdAt: FieldValue.serverTimestamp(),
  };

  await firestore.runTransaction(async (transaction) => {
    const admin = await transaction.get(adminRef);
    if (!admin.exists) throw new HttpsError("permission-denied", "Only platform administrators can moderate.");

    if (action.action === "review") {
      const targetRef = firestore.collection(action.kind).doc(action.id);
      const target = await transaction.get(targetRef);
      if (!target.exists) throw new HttpsError("not-found", "The item no longer exists.");
      if (target.data()?.status !== "pending") {
        throw new HttpsError("failed-precondition", "Only pending items can be reviewed.");
      }

      transaction.update(targetRef, {
        status: action.status,
        reviewedAt: FieldValue.serverTimestamp(),
        reviewedBy: uid,
      });
    } else {
      const reportRef = firestore.collection("reports").doc(action.reportId);
      const report = await transaction.get(reportRef);
      if (!report.exists) throw new HttpsError("not-found", "The report no longer exists.");
      transaction.delete(reportRef);
    }

    transaction.create(auditRef, audit);
  });
}

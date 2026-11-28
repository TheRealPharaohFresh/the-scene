import { beforeEach, describe, expect, it, vi } from "vitest";
import { isUnread, matchIdFor, otherMember, previewText, tryCreateMatch, validateMessage } from "./messages";

const firestore = vi.hoisted(() => ({
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  doc: vi.fn(() => "match-reference"),
  serverTimestamp: vi.fn(() => "timestamp"),
}));

vi.mock("./firebaseClient", () => ({
  initFirebase: async () => ({ auth: { currentUser: { uid: "a" } }, firestore: {} }),
}));
vi.mock("firebase/firestore", () => firestore);

describe("messages helpers", () => {
  it("builds the same match id regardless of order and finds the other member", () => {
    expect(matchIdFor("b", "a")).toBe("a_b");
    expect(matchIdFor("a", "b")).toBe("a_b");
    expect(otherMember("a_b", "a")).toBe("b");
    expect(otherMember("a_b", "b")).toBe("a");
  });

  describe("match creation errors", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("propagates read failures rather than treating them as a missing match", async () => {
      const error = Object.assign(new Error("Service unavailable"), { code: "unavailable" });
      firestore.getDoc.mockRejectedValue(error);
      await expect(tryCreateMatch("a", "b")).rejects.toBe(error);
      expect(firestore.setDoc).not.toHaveBeenCalled();
    });

    it("tries to create a match when rules deny reading a nonexistent match", async () => {
      firestore.getDoc.mockRejectedValue(Object.assign(new Error("Permission denied"), { code: "permission-denied" }));
      firestore.setDoc.mockResolvedValue(undefined);
      await expect(tryCreateMatch("a", "b")).resolves.toBe(true);
      expect(firestore.setDoc).toHaveBeenCalledOnce();
    });
  });

  it("validates and previews message text", () => {
    expect(validateMessage("   ")).not.toBeNull();
    expect(validateMessage("hi")).toBeNull();
    expect(validateMessage("x".repeat(2001))).not.toBeNull();
    expect(previewText("  a\n\n b ").length).toBeLessThanOrEqual(120);
    expect(previewText("  a\n\n b ")).toBe("a b");
  });

  it("flags only other members' newer messages as unread", () => {
    expect(isUnread({ lastMessageAt: 10, lastSenderId: "b" }, "a", 5)).toBe(true);
    expect(isUnread({ lastMessageAt: 10, lastSenderId: "b" }, "a", 10)).toBe(false);
    expect(isUnread({ lastMessageAt: 10, lastSenderId: "a" }, "a", 0)).toBe(false);
    expect(isUnread({ lastMessageAt: 10, lastSenderId: "" }, "a", 0)).toBe(false);
  });
});

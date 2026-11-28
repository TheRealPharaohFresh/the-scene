import { describe, expect, it } from "vitest";
import {
  fitWithin,
  normalizePhotoUrl,
  photoList,
  photoReferenceFromUrl,
  photoUrlFromReference,
  validatePhotoFile,
} from "./photos";

describe("photos", () => {
  it("scales the longest edge down and keeps small images as they are", () => {
    expect(fitWithin(4000, 3000, 1280)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(3000, 4000, 1280)).toEqual({ width: 960, height: 1280 });
    expect(fitWithin(800, 600, 1280)).toEqual({ width: 800, height: 600 });
  });

  it("accepts only reasonably sized images", () => {
    expect(validatePhotoFile({ type: "image/png", size: 1000 })).toBeNull();
    expect(validatePhotoFile({ type: "image/gif", size: 1000 })).toMatch(/JPEG/);
    expect(validatePhotoFile({ type: "image/jpeg", size: 6 * 1024 * 1024 })).toMatch(/5 MB/);
    expect(validatePhotoFile({ type: "image/jpeg", size: 0 })).toMatch(/empty/);
  });

  it("lists photos with a legacy profile photo fallback and a 6 photo cap", () => {
    expect(photoList({})).toEqual([]);
    expect(photoList({ profilePhotoUrl: "https://x/a" })).toEqual(["https://x/a"]);
    const many = Array.from({ length: 9 }, (_, index) => `https://x/${index}`);
    expect(photoList({ photos: many, profilePhotoUrl: "https://x/old" })).toHaveLength(6);
  });

  it("round-trips an owned Firebase photo URL through its compact stored reference", () => {
    const bucket = "the-scene.firebasestorage.app";
    const userId = "owner";
    const url = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/users%2F${userId}%2Fphotos%2Fphoto0001.jpg?alt=media&token=0123456789abcdef0123456789abcdef`;
    const reference = "photo0001.jpg:0123456789abcdef0123456789abcdef";

    expect(photoReferenceFromUrl(url, userId, bucket)).toEqual(reference);
    expect(photoUrlFromReference(reference, userId, bucket)).toBe(url);
    expect(photoUrlFromReference(reference, "someone-else", bucket)).not.toBe(url);
    expect(normalizePhotoUrl(url, userId, bucket)).toBe(url);
  });

  it("rejects foreign-bucket, foreign-user, and malformed photo URLs", () => {
    const bucket = "the-scene.firebasestorage.app";
    const token = "0123456789abcdef0123456789abcdef";
    const url = (owner: string) =>
      `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/users%2F${owner}%2Fphotos%2Fphoto0001.jpg?alt=media&token=${token}`;

    expect(() => photoReferenceFromUrl(url("owner"), "owner", "other-bucket")).toThrow(/Storage bucket/);
    expect(() => photoReferenceFromUrl(url("someone-else"), "owner", bucket)).toThrow(/own account/);
    expect(() => photoReferenceFromUrl("https://example.com/photo.jpg", "owner", bucket)).toThrow(/Firebase Storage/);
    expect(photoUrlFromReference(`../someone/photo.jpg:${token}`, "owner", bucket)).toBeUndefined();
    expect(normalizePhotoUrl("https://example.com/photo.jpg", "owner", bucket)).toBeUndefined();
  });
});

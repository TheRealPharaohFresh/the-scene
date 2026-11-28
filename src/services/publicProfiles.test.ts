import { describe, expect, it } from "vitest";
import { buildPublicProfile, normalizePublicProfile } from "./publicProfiles";
import type { UserProfile } from "../types/profile";

const profile: UserProfile = {
  userId: "u1",
  displayName: " Nova ",
  gender: "Female",
  entertainmentCategory: "Music",
  entertainmentCategories: ["Music"],
  roles: ["Producer"],
  bio: " Makes beats. ",
  stateCode: "ny",
  city: " Brooklyn ",
  location: "Brooklyn, NY",
  portfolioUrl: "https://example.com/",
  socialMedia: { instagram: "https://instagram.com/nova" },
  lookingFor: ["Networking"],
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("buildPublicProfile", () => {
  it("keeps only fields that are safe to share", () => {
    const result = buildPublicProfile(profile, "u1", true);
    expect(result).toEqual({
      userId: "u1",
      displayName: "Nova",
      entertainmentCategory: "Music",
      entertainmentCategories: ["Music"],
      roles: ["Producer"],
      bio: "Makes beats.",
      stateCode: "NY",
      city: "Brooklyn",
      lookingFor: ["Networking"],
      discoverable: true,
      shared: ["bio", "location", "lookingFor"],
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    expect(result).not.toHaveProperty("gender");
    expect(result).not.toHaveProperty("socialMedia");
    expect(result).not.toHaveProperty("portfolioUrl");
    expect(result).not.toHaveProperty("location");
  });

  it("blanks fields the owner does not share and includes links only when shared", () => {
    const hidden = buildPublicProfile(profile, "u1", true, []);
    expect(hidden).toMatchObject({ bio: "", city: "", lookingFor: [], shared: [] });
    expect(hidden).not.toHaveProperty("links");

    const withLinks = buildPublicProfile(profile, "u1", true, ["links"]);
    expect(withLinks.links?.portfolioUrl).toBe("https://example.com/");
    expect(withLinks.links?.socialMedia.instagram).toBe("https://instagram.com/nova");
    expect(withLinks.bio).toBe("");
  });

  it("includes a photo only when present and requires a category", () => {
    expect(buildPublicProfile({ ...profile, profilePhotoUrl: "https://example.com/a.png" }, "u1", false)).toMatchObject({
      profilePhotoUrl: "https://example.com/a.png",
      discoverable: false,
    });
    expect(() => buildPublicProfile({
      ...profile,
      entertainmentCategory: undefined,
      entertainmentCategories: [],
    }, "u1", true)).toThrow();
  });

  it("exposes every selected field while preserving a primary legacy category", () => {
    const result = buildPublicProfile({
      ...profile,
      entertainmentCategory: "Music",
      entertainmentCategories: ["Music", "Film"],
      roles: ["Producer", "Actor"],
    }, "u1", true);

    expect(result.entertainmentCategory).toBe("Music");
    expect(result.entertainmentCategories).toEqual(["Music", "Film"]);
    expect(result.roles).toEqual(["Producer", "Actor"]);
  });
});

describe("normalizePublicProfile", () => {
  it("reconstructs public photo URLs from compact Storage references", () => {
    const bucket = "the-scene.firebasestorage.app";
    const photo = "photo0001.jpg:0123456789abcdef0123456789abcdef";

    expect(normalizePublicProfile({
      discoverable: true,
      entertainmentCategory: "Music",
      photos: [photo],
    }, "u2", bucket)?.photos).toEqual([
      `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/users%2Fu2%2Fphotos%2Fphoto0001.jpg?alt=media&token=0123456789abcdef0123456789abcdef`,
    ]);
  });

  it("does not render unowned or malformed public photo values", () => {
    expect(normalizePublicProfile({
      discoverable: true,
      entertainmentCategory: "Music",
      photos: ["https://example.com/photo.jpg", "../someone/photo.jpg:token"],
    }, "u2", "the-scene.firebasestorage.app")?.photos).toEqual([]);
  });

  it("rejects hidden or malformed documents and sanitizes the rest", () => {
    expect(normalizePublicProfile({ discoverable: false, entertainmentCategory: "Music" }, "u2")).toBeNull();
    expect(normalizePublicProfile({ discoverable: true, entertainmentCategory: "Nope" }, "u2")).toBeNull();
    expect(
      normalizePublicProfile(
        {
          discoverable: true,
          entertainmentCategory: "Music",
          displayName: "Kai",
          roles: ["DJ", 5],
          lookingFor: ["Friends", "Marriage"],
          profilePhotoUrl: "javascript:alert(1)",
        },
        "u2",
      ),
    ).toMatchObject({ userId: "u2", displayName: "Kai", roles: ["DJ"], lookingFor: ["Friends"], bio: "" });
  });

  it("reads legacy scalar categories and normalizes multi-field profiles", () => {
    expect(normalizePublicProfile({
      discoverable: true,
      entertainmentCategory: "Music",
    }, "legacy")).toMatchObject({
      entertainmentCategory: "Music",
      entertainmentCategories: ["Music"],
    });

    expect(normalizePublicProfile({
      discoverable: true,
      entertainmentCategory: "Music",
      entertainmentCategories: ["Music", "Film"],
    }, "multi")).toMatchObject({
      entertainmentCategory: "Music",
      entertainmentCategories: ["Music", "Film"],
    });
  });
});

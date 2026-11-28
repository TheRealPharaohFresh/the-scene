// @vitest-environment jsdom
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  getCurrentUserId,
  listenForAuthState,
  loginUser,
  logoutUser,
  registerUser,
  sendPasswordReset,
} from "../src/features/auth/authService";
import { fetchUserProfile, saveUserProfile } from "../src/services/firebase";
import { initFirebase } from "../src/services/firebaseClient";
import type { UserProfile } from "../src/types/profile";

const projectId = "demo-the-scene";
let authEmulatorAccountsUrl: string;
const testEnvironmentPromise = initializeTestEnvironment({
  projectId,
  firestore: {
    rules: readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8"),
  },
});
let testEnvironment: RulesTestEnvironment;

function validProfile(userId: string): UserProfile {
  return {
    userId,
    displayName: "Demo Creative",
    gender: "Prefer not to say",
    entertainmentCategory: "Music",
    roles: ["Producer"],
    bio: "A profile created against local emulators.",
    stateCode: "NY",
    city: "New York",
    portfolioUrl: "",
    socialMedia: { instagram: "" },
    lookingFor: ["Networking"],
    createdAt: new Date().toISOString(),
  };
}

beforeAll(async () => {
  vi.stubEnv("VITE_FIREBASE_API_KEY", "demo-api-key");
  vi.stubEnv("VITE_FIREBASE_AUTH_DOMAIN", "localhost");
  vi.stubEnv("VITE_FIREBASE_PROJECT_ID", projectId);
  vi.stubEnv("VITE_FIREBASE_APP_ID", "demo-app-id");
  vi.stubEnv("VITE_FIREBASE_STORAGE_BUCKET", `${projectId}.appspot.com`);
  vi.stubEnv("VITE_USE_FIREBASE_EMULATORS", "true");
  authEmulatorAccountsUrl = `http://127.0.0.1:9099/emulator/v1/projects/${projectId}/accounts`;
  testEnvironment = await testEnvironmentPromise;
});

afterEach(async () => {
  await logoutUser();
  window.localStorage.clear();
  const response = await fetch(authEmulatorAccountsUrl, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(`Could not clear local Auth emulator test accounts: ${response.status}.`);
  }
  await testEnvironment.clearFirestore();
});

afterAll(async () => {
  await testEnvironment.cleanup();
  vi.unstubAllEnvs();
});

describe("Auth and profile flows against local Firebase emulators", () => {
  it("registers, persists and reloads a profile, restores auth, logs out, and sends a reset email", async () => {
    const email = `creative-${randomUUID()}@example.test`;
    const password = "Test-password-123";
    const registeredUser = await registerUser({
      username: "demo-creative",
      email,
      firstName: "Demo",
      lastName: "Creative",
      password,
      adultAttested: true,
    });
    expect(registeredUser.profileComplete).toBe(false);

    const client = await initFirebase();
    if (!client) throw new Error("Firebase emulator client did not initialize.");
    const accountSnapshot = await getDoc(doc(client.firestore, "users", registeredUser.uid));
    expect(accountSnapshot.data()?.adultAttested).toBe(true);
    expect(accountSnapshot.data()?.adultAttestedAt).toBeDefined();

    const bucket = `${projectId}.appspot.com`;
    const photoUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/users%2F${registeredUser.uid}%2Fphotos%2Fphoto0001.jpg?alt=media&token=0123456789abcdef0123456789abcdef`;
    const profile = { ...validProfile(registeredUser.uid), photos: [photoUrl] };
    await saveUserProfile(registeredUser.uid, profile);
    await saveUserProfile(registeredUser.uid, {
      ...profile,
      bio: "Updated against the local Firestore emulator.",
      city: "Brooklyn",
    });
    await logoutUser();
    expect(getCurrentUserId()).toBeNull();

    const signedInUser = await loginUser({ email, password });
    expect(signedInUser.uid).toBe(registeredUser.uid);
    expect(signedInUser.profileComplete).toBe(true);
    expect(await fetchUserProfile(registeredUser.uid)).toMatchObject({
      userId: registeredUser.uid,
      displayName: "Demo Creative",
      city: "Brooklyn",
      bio: "Updated against the local Firestore emulator.",
      photos: [photoUrl],
    });

    let unsubscribe: () => void = () => {};
    const restoredUser = await new Promise<{ uid: string; profileComplete: boolean }>(
      (resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Timed out waiting for auth restore.")), 5000);
        void listenForAuthState((user) => {
          if (user?.uid !== registeredUser.uid || user.profileStatusError) return;
          clearTimeout(timeout);
          resolve(user);
        }).then((stop) => {
          unsubscribe = stop;
        }, reject);
      },
    );
    unsubscribe();
    expect(restoredUser).toMatchObject({ uid: registeredUser.uid, profileComplete: true });

    await sendPasswordReset(email);
    await logoutUser();
  });

  it("rejects registration when the adult self-attestation is missing", async () => {
    await expect(
      registerUser({
        username: "not-attested",
        email: `not-attested-${randomUUID()}@example.test`,
        firstName: "Demo",
        lastName: "User",
        password: "Test-password-123",
        adultAttested: false,
      }),
    ).rejects.toThrow("at least 18");
  });

  it("hydrates a legacy scalar-category profile and rewrites it with the current schema", async () => {
    const user = await registerUser({
      username: "legacy-creative",
      email: `legacy-${randomUUID()}@example.test`,
      firstName: "Legacy",
      lastName: "Creative",
      password: "Test-password-123",
      adultAttested: true,
    });
    const client = await initFirebase();
    if (!client) throw new Error("Firebase emulator client did not initialize.");

    const legacyProfile = {
      userId: user.uid,
      displayName: "Legacy Creative",
      gender: "Prefer not to say",
      entertainmentCategory: "Music",
      roles: ["Producer"],
      bio: "Loaded from the previous single-category profile schema.",
      location: "New York, NY",
      portfolioUrl: "",
      socialMedia: { instagram: "" },
      lookingFor: ["Networking"],
      createdAt: new Date().toISOString(),
    };
    await testEnvironment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "profiles", user.uid), legacyProfile);
    });

    const hydratedProfile = await fetchUserProfile(user.uid);
    if (!hydratedProfile) throw new Error("The legacy profile was not loaded.");
    expect(hydratedProfile).toMatchObject({
      entertainmentCategory: "Music",
      entertainmentCategories: ["Music"],
      roles: ["Producer"],
      location: "New York, NY",
    });

    await saveUserProfile(user.uid, hydratedProfile);
    const publicRef = doc(client.firestore, "publicProfiles", user.uid);
    expect((await getDoc(publicRef)).data()?.discoverable).toBe(false);
    const otherMember = testEnvironment.authenticatedContext("other-member").firestore();
    await assertFails(getDoc(doc(otherMember, "publicProfiles", user.uid)));

    await saveUserProfile(user.uid, hydratedProfile, {
      discoverable: true,
      shared: ["bio"],
    });
    const savedProfile = await getDoc(doc(client.firestore, "profiles", user.uid));
    expect(savedProfile.data()?.entertainmentCategories).toEqual(["Music"]);
    expect(savedProfile.data()?.createdAt).toBe(legacyProfile.createdAt);
    const publicProfile = await assertSucceeds(getDoc(doc(otherMember, "publicProfiles", user.uid)));
    expect(publicProfile.data()).toMatchObject({
      entertainmentCategories: ["Music"],
      bio: "Loaded from the previous single-category profile schema.",
      city: "",
      discoverable: true,
    });
    expect(publicProfile.data()).not.toHaveProperty("location");
    expect(publicProfile.data()).not.toHaveProperty("gender");
    expect(publicProfile.data()).not.toHaveProperty("email");
  });
});

import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

async function registerMember(
  page: Page,
  nickname: string,
  suffix: string,
  customizeProfile?: (page: Page) => Promise<void>,
) {
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Join The Scene" })).toBeVisible({
    timeout: 10_000,
  });
  await page.getByLabel("Username").fill(`scene-${suffix.slice(0, 12)}`);
  await page.getByLabel("Email").fill(`scene-${suffix}@example.com`);
  await page.getByLabel("First name").fill("Scene");
  await page.getByLabel("Last name").fill("Member");
  await page.getByLabel("Password").fill("test-password-123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Create your profile" })).toBeVisible({
    timeout: 20_000,
  });
  await page.getByLabel("Nickname (optional)").fill(nickname);
  await page.getByRole("checkbox", { name: "Music", exact: true }).check();
  await page.getByRole("checkbox", { name: "Producer", exact: true }).check();
  await customizeProfile?.(page);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toContainText("Profile saved", { timeout: 10_000 });
  await expect(page).toHaveURL(/\/discover$/, { timeout: 10_000 });
}

test("a new member can register and save a profile", async ({ page }) => {
  const suffix = randomUUID();
  const nickname = `Scene Member ${suffix.slice(0, 8)}`;
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: { url: string; error: string | null }[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("requestfailed", (request) => {
    failedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText ?? null,
    });
  });

  await registerMember(page, nickname, suffix, async (profilePage) => {
    await profilePage.getByLabel("State or territory").selectOption("NY");
    await profilePage.getByRole("textbox", { name: "City" }).fill("New York");
    await profilePage.getByRole("checkbox", { name: "Networking", exact: true }).check();
  });

  await page.goto("/edit-profile");
  await expect(page.getByRole("heading", { name: "Edit your profile" })).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByLabel("Nickname (optional)")).toHaveValue(nickname);
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests.filter(({ url, error }) => !(
    error === "net::ERR_ABORTED"
    && /google\.firestore\.v1\.Firestore\/(?:Listen|Write)\/channel/.test(url)
  ))).toEqual([]);
});

test("members can mutually match, chat, and block further messages", async ({ browser }) => {
  test.setTimeout(120_000);
  const suffix = randomUUID();
  const firstNickname = `First Scene ${suffix.slice(0, 8)}`;
  const secondNickname = `Second Scene ${suffix.slice(0, 8)}`;
  const firstContext = await browser.newContext();
  const secondContext = await browser.newContext();

  try {
    const firstPage = await firstContext.newPage();
    const secondPage = await secondContext.newPage();
    await registerMember(firstPage, firstNickname, `${suffix}-first`);
    await registerMember(secondPage, secondNickname, `${suffix}-second`);

    await firstPage.goto("/discover");
    const secondMemberCard = firstPage.getByRole("article", {
      name: new RegExp(secondNickname),
    });
    await expect(secondMemberCard).toBeVisible({ timeout: 10_000 });
    await firstPage.getByRole("button", { name: "Like" }).click();
    await expect(secondMemberCard).toHaveCount(0, { timeout: 10_000 });

    await secondPage.goto("/discover");
    const firstMemberCard = secondPage.getByRole("article", {
      name: new RegExp(firstNickname),
    });
    await expect(firstMemberCard).toBeVisible({ timeout: 10_000 });
    await secondPage.getByRole("button", { name: "Like" }).click();
    await expect(secondPage.getByRole("dialog", { name: "It's a match" })).toBeVisible({
      timeout: 10_000,
    });
    await secondPage.getByRole("button", { name: "Send a message" }).click();
    await expect(secondPage).toHaveURL(/\/chat\/[^/]+$/);
    const chatPath = new URL(secondPage.url()).pathname;

    await secondPage.getByRole("textbox", { name: "Message" }).fill("Hello from the emulator journey.");
    await secondPage.getByRole("button", { name: "Send" }).click();
    await expect(secondPage.getByText("Hello from the emulator journey.", { exact: true })).toBeVisible({
      timeout: 10_000,
    });

    await secondPage.getByRole("button", { name: "Block", exact: true }).click();
    await expect(secondPage).toHaveURL(/\/matches$/, { timeout: 10_000 });

    await firstPage.goto(chatPath);
    await firstPage.getByRole("textbox", { name: "Message" }).fill("This should be blocked.");
    await firstPage.getByRole("button", { name: "Send" }).click();
    await expect(firstPage.getByRole("alert")).toContainText("couldn't send", { timeout: 10_000 });
  } finally {
    await Promise.all([firstContext.close(), secondContext.close()]);
  }
});

test("login failures and password reset provide feedback", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible({
    timeout: 10_000,
  });
  await page.getByLabel("Email").fill(`unknown-${randomUUID()}@example.com`);
  await page.getByLabel("Password").fill("incorrect-password");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("alert")).not.toBeEmpty();

  const email = `reset-${randomUUID()}@example.com`;
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Email for password reset").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText(
    "If an account with that email exists",
    { timeout: 10_000 },
  );
});

test("a member can complete a password reset from an action link", async ({ page }) => {
  const email = `reset-${randomUUID()}@example.com`;
  const signupResponse = await page.request.post(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key",
    {
      data: {
        email,
        password: "old-password-123",
        returnSecureToken: true,
      },
    },
  );
  expect(signupResponse.ok()).toBeTruthy();

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible({
    timeout: 10_000,
  });
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Email for password reset").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText(
    "If an account with that email exists",
    { timeout: 10_000 },
  );

  const codesResponse = await page.request.get(
    "http://127.0.0.1:9099/emulator/v1/projects/demo-the-scene/oobCodes",
  );
  expect(codesResponse.ok()).toBeTruthy();
  const { oobCodes } = await codesResponse.json() as {
    oobCodes: { email: string; oobCode: string; requestType: string }[];
  };
  const resetCode = oobCodes.find(
    (item) => item.email === email && item.requestType === "PASSWORD_RESET",
  )?.oobCode;
  if (!resetCode) throw new Error("The Auth emulator did not return a password reset code.");

  await page.goto(`/reset-password?mode=resetPassword&oobCode=${encodeURIComponent(resetCode)}`);
  await page.getByLabel("New password", { exact: true }).fill("new-password-456");
  await page.getByLabel("Confirm new password", { exact: true }).fill("mismatched-password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("alert")).toContainText("passwords do not match");

  await page.getByLabel("Confirm new password", { exact: true }).fill("new-password-456");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("status")).toContainText("Your password has been updated");

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible({
    timeout: 10_000,
  });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("new-password-456");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page).toHaveURL(/\/create-profile$/, { timeout: 10_000 });
});

test("offline authentication requests show an actionable error", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible({
    timeout: 10_000,
  });
  await page.route(/accounts:signInWithPassword/, (route) => route.abort("internetdisconnected"));
  await page.getByLabel("Email").fill(`offline-${randomUUID()}@example.com`);
  await page.getByLabel("Password").fill("password-123");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("alert")).not.toBeEmpty();
});

test("unauthenticated members cannot open protected pages", async ({ page }) => {
  await page.goto("/edit-profile");
  await expect(page).toHaveURL(/\/login$/, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("unknown routes explain the error and offer a return path", async ({ page }) => {
  await page.goto("/not-a-real-route");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByRole("link", { name: "Return to The Scene" })).toHaveAttribute(
    "href",
    "/",
  );
});

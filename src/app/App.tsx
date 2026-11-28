import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";

import SplashScreen from "../features/splash/SplashScreen";
import ProtectedRoute from "../components/ui/layout/ProtectedRoute";
import { hasCompletedProfile, listenForAuthState } from "../features/auth/authService";

import "./App.css";

const Login = lazy(() => import("../features/auth/Login"));
const Register = lazy(() => import("../features/auth/Register"));
const ResetPassword = lazy(() => import("../features/auth/ResetPassword"));
const CreateProfile = lazy(() => import("../features/auth/onboarding/CreateProfile"));
const Dashboard = lazy(() => import("../features/auth/dashboard/Dashboard"));
const Profile = lazy(() => import("../features/auth/profile/Profile"));
const MemberProfile = lazy(() => import("../features/auth/discovery/MemberProfile"));
const Forum = lazy(() => import("../features/community/Forum"));
const ThreadPage = lazy(() => import("../features/community/ThreadPage"));
const GroupPage = lazy(() => import("../features/community/GroupPage"));
const Opportunities = lazy(() => import("../features/community/Opportunities"));
const BusinessPage = lazy(() => import("../features/community/Business"));
const Admin = lazy(() => import("../features/community/Admin"));
const Premium = lazy(() => import("../features/community/Premium"));
const Matches = lazy(() => import("../features/messages/Matches"));
const Chat = lazy(() => import("../features/messages/Chat"));
const Terms = lazy(() => import("../features/legal/Legal").then((m) => ({ default: m.Terms })));
const Privacy = lazy(() => import("../features/legal/Legal").then((m) => ({ default: m.Privacy })));
const Discover = lazy(() => import("../features/auth/discovery/Discover"));
const LocationSimulation = import.meta.env.DEV && import.meta.env.VITE_LOCATION_SIMULATION === "true"
  ? lazy(() => import("../features/auth/discovery/LocationSimulation"))
  : null;

function HomeRedirect() {
  const [authReady, setAuthReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [authError, setAuthError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let mounted = true;

    void listenForAuthState((user) => {
      if (mounted) {
        setUserId(user?.uid ?? null);
        setAuthError(user?.profileStatusError ?? "");
        setAuthReady(true);
      }
    }).then((stopListening) => {
      if (mounted) unsubscribe = stopListening;
      else stopListening();
    }).catch((error: unknown) => {
      if (!mounted) return;
      setAuthError(error instanceof Error ? error.message : "Unable to verify your sign-in status.");
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [retryCount]);

  if (!authReady) {
    return <SplashScreen />;
  }

  if (authError) {
    return (
      <div role="alert">
        <p>{authError}</p>
        <button
          type="button"
          onClick={() => {
            setAuthError("");
            setAuthReady(false);
            setRetryCount((count) => count + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!userId) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={hasCompletedProfile(userId) ? "/discover" : "/create-profile"} replace />;
}

function NotFound() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeContent: "center",
        gap: 12,
        padding: 24,
        background: "#050408",
        color: "#F5F4F2",
        textAlign: "center",
      }}
    >
      <h1 style={{ margin: 0 }}>Page not found</h1>
      <p style={{ margin: 0 }}>That page may have moved or no longer exists.</p>
      <Link to="/" style={{ color: "#F5F4F2" }}>Return to The Scene</Link>
    </main>
  );
}

function App() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 4000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <BrowserRouter>
      {showSplash ? (
        <SplashScreen />
      ) : (
        <Suspense fallback={<SplashScreen />}>
          <Routes>
            {LocationSimulation ? <Route path="/dev/location-discovery" element={<LocationSimulation />} /> : null}
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/create-profile"
              element={
                <ProtectedRoute requireProfileComplete={false}>
                  <CreateProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/edit-profile"
              element={
                <ProtectedRoute>
                  <CreateProfile editMode />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/discover"
              element={
                <ProtectedRoute>
                  <Discover />
                </ProtectedRoute>
              }
            />
            <Route
              path="/members/:memberId"
              element={
                <ProtectedRoute>
                  <MemberProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/forum"
              element={
                <ProtectedRoute>
                  <Forum />
                </ProtectedRoute>
              }
            />
            <Route
              path="/forum/threads/:threadId"
              element={
                <ProtectedRoute>
                  <ThreadPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/groups/:groupId"
              element={
                <ProtectedRoute>
                  <GroupPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/premium"
              element={
                <ProtectedRoute>
                  <Premium />
                </ProtectedRoute>
              }
            />
            <Route
              path="/matches"
              element={
                <ProtectedRoute>
                  <Matches />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chat/:matchId"
              element={
                <ProtectedRoute>
                  <Chat />
                </ProtectedRoute>
              }
            />
            <Route
              path="/opportunities"
              element={
                <ProtectedRoute>
                  <Opportunities />
                </ProtectedRoute>
              }
            />
            <Route
              path="/business"
              element={
                <ProtectedRoute>
                  <BusinessPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <Admin />
                </ProtectedRoute>
              }
            />
            <Route path="/" element={<HomeRedirect />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      )}
    </BrowserRouter>
  );
}

export default App;

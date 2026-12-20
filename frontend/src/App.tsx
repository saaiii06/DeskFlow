import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Tickets from "./pages/Tickets";
import { Requests, Approvals } from "./pages/Requests";
import { Assets, Applications } from "./pages/Resources";
import People from "./pages/People";
import Notifications from "./pages/Notifications";
import ChangePassword from "./pages/ChangePassword";
import { Loading } from "./components/Shared";
const qc = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15000, refetchOnWindowFocus: false },
  },
});
function Guard({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword === true)
    return <Navigate to="/change-password" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}
function ChangePasswordRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword !== true) return <Navigate to="/" replace />;
  return <ChangePassword />;
}
function Shell() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? (
            user.mustChangePassword === true ? (
              <Navigate to="/change-password" replace />
            ) : (
              <Navigate to="/" replace />
            )
          ) : (
            <Login />
          )
        }
      />
      <Route path="/change-password" element={<ChangePasswordRoute />} />
      <Route
        element={
          <Guard>
            <Layout />
          </Guard>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="tickets" element={<Tickets />} />
        <Route
          path="requests"
          element={
            <Guard roles={["EMPLOYEE"]}>
              <Requests />
            </Guard>
          }
        />
        <Route
          path="approvals"
          element={
            <Guard roles={["MANAGER"]}>
              <Approvals />
            </Guard>
          }
        />
        <Route
          path="assets"
          element={
            <Guard roles={["ADMIN", "IT_SUPPORT", "EMPLOYEE"]}>
              <Assets />
            </Guard>
          }
        />
        <Route
          path="applications"
          element={
            <Guard roles={["ADMIN", "IT_SUPPORT", "EMPLOYEE"]}>
              <Applications />
            </Guard>
          }
        />
        <Route
          path="people"
          element={
            <Guard roles={["ADMIN", "MANAGER"]}>
              <People />
            </Guard>
          }
        />
        <Route path="notifications" element={<Notifications />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <BrowserRouter>
          <Shell />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

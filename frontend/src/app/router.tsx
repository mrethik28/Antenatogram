import { createBrowserRouter, type RouteObject } from "react-router";
import { RedirectIfSignedIn, RequireAuth } from "../auth/guards.tsx";
import { FullPageSpinner } from "../components/layout/FullPageSpinner.tsx";
import { AuthLayout } from "../components/layout/AuthLayout.tsx";
import { RootLayout } from "../components/layout/RootLayout.tsx";
import { NotFoundPage, RouteErrorPage } from "../pages/ErrorPages.tsx";
import { LandingPage } from "../pages/LandingPage.tsx";

/*
 * The landing page ships in the first bundle; everything else loads when first visited, so
 * a visitor reading about the app doesn't download the forms, charts and signed-in screens.
 */
const page = <M, K extends keyof M>(
  load: () => Promise<M>,
  name: K,
): Pick<RouteObject, "lazy"> => ({
  lazy: async () => ({ Component: (await load())[name] as React.ComponentType }),
});

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <FullPageSpinner />,
    children: [
      { path: "/", element: <LandingPage /> },
      {
        // Loaded up front: the landing page shares its footer.
        element: <AuthLayout />,
        children: [
          {
            element: <RedirectIfSignedIn />,
            children: [
              { path: "/login", ...page(() => import("../pages/auth/LoginPage.tsx"), "LoginPage") },
              {
                path: "/register",
                ...page(() => import("../pages/auth/RegisterPage.tsx"), "RegisterPage"),
              },
              {
                path: "/forgot-password",
                ...page(() => import("../pages/auth/ForgotPasswordPage.tsx"), "ForgotPasswordPage"),
              },
            ],
          },
          // Email links work whether or not someone is logged in on this browser.
          {
            path: "/verify-email",
            ...page(() => import("../pages/auth/VerifyEmailPage.tsx"), "VerifyEmailPage"),
          },
          {
            path: "/reset-password",
            ...page(() => import("../pages/auth/ResetPasswordPage.tsx"), "ResetPasswordPage"),
          },
        ],
      },
      {
        path: "/app",
        element: <RequireAuth />,
        children: [
          {
            ...page(() => import("../components/layout/AppShell.tsx"), "AppShell"),
            children: [
              { index: true, ...page(() => import("../pages/app/HomePage.tsx"), "HomePage") },
              {
                path: "account",
                ...page(() => import("../pages/app/AccountPage.tsx"), "AccountPage"),
              },
              {
                element: <RequireAuth role="patient" />,
                children: [
                  {
                    path: "readings",
                    ...page(() => import("../pages/app/patient/ReadingsPage.tsx"), "ReadingsPage"),
                  },
                  {
                    path: "appointments",
                    ...page(() => import("../pages/app/patient/VisitsPage.tsx"), "VisitsPage"),
                  },
                  {
                    path: "documents",
                    ...page(
                      () => import("../pages/app/patient/DocumentsPage.tsx"),
                      "DocumentsPage",
                    ),
                  },
                  {
                    path: "care",
                    ...page(() => import("../pages/app/patient/CarePage.tsx"), "CarePage"),
                  },
                  {
                    path: "pregnancy",
                    ...page(
                      () => import("../pages/app/patient/PregnancyPage.tsx"),
                      "PregnancyPage",
                    ),
                  },
                ],
              },
              {
                element: <RequireAuth role="doctor" />,
                children: [
                  {
                    path: "patients/:patientId",
                    ...page(() => import("../pages/app/doctor/PatientPage.tsx"), "PatientPage"),
                  },
                  {
                    path: "schedule",
                    ...page(() => import("../pages/app/doctor/SchedulePage.tsx"), "SchedulePage"),
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);

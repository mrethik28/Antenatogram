import { createBrowserRouter, type RouteObject } from "react-router";
import { RedirectIfSignedIn, RequireAuth } from "../auth/guards.tsx";
import { FullPageSpinner } from "../components/layout/FullPageSpinner.tsx";
import { RootLayout } from "../components/layout/RootLayout.tsx";
import { NotFoundPage, RouteErrorPage } from "../pages/ErrorPages.tsx";
import { LandingPage } from "../pages/LandingPage.tsx";

/*
 * The landing page ships in the first bundle; everything else loads when first visited, so
 * a visitor reading about the app doesn't download the forms, validation and signed-in screens.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <FullPageSpinner />,
    children: [
      { path: "/", element: <LandingPage /> },
      {
        lazy: async () => ({
          Component: (await import("../components/layout/AuthLayout.tsx")).AuthLayout,
        }),
        children: [
          {
            element: <RedirectIfSignedIn />,
            children: [
              {
                path: "/login",
                lazy: async () => ({
                  Component: (await import("../pages/auth/LoginPage.tsx")).LoginPage,
                }),
              },
              {
                path: "/register",
                lazy: async () => ({
                  Component: (await import("../pages/auth/RegisterPage.tsx")).RegisterPage,
                }),
              },
              {
                path: "/forgot-password",
                lazy: async () => ({
                  Component: (await import("../pages/auth/ForgotPasswordPage.tsx"))
                    .ForgotPasswordPage,
                }),
              },
            ],
          },
          // Email links work whether or not someone is logged in on this browser.
          {
            path: "/verify-email",
            lazy: async () => ({
              Component: (await import("../pages/auth/VerifyEmailPage.tsx")).VerifyEmailPage,
            }),
          },
          {
            path: "/reset-password",
            lazy: async () => ({
              Component: (await import("../pages/auth/ResetPasswordPage.tsx")).ResetPasswordPage,
            }),
          },
        ],
      },
      {
        path: "/app",
        element: <RequireAuth />,
        children: [
          {
            lazy: async () => ({
              Component: (await import("../components/layout/AppShell.tsx")).AppShell,
            }),
            children: [
              {
                index: true,
                lazy: async () => ({
                  Component: (await import("../pages/app/sections.tsx")).HomePage,
                }),
              },
              {
                path: "account",
                lazy: async () => ({
                  Component: (await import("../pages/app/AccountPage.tsx")).AccountPage,
                }),
              },
              {
                element: <RequireAuth role="patient" />,
                children: [
                  {
                    path: "readings",
                    lazy: async () => ({
                      Component: (await import("../pages/app/sections.tsx")).ReadingsPage,
                    }),
                  },
                  {
                    path: "appointments",
                    lazy: async () => ({
                      Component: (await import("../pages/app/sections.tsx")).AppointmentsPage,
                    }),
                  },
                  {
                    path: "documents",
                    lazy: async () => ({
                      Component: (await import("../pages/app/sections.tsx")).DocumentsPage,
                    }),
                  },
                  {
                    path: "care",
                    lazy: async () => ({
                      Component: (await import("../pages/app/sections.tsx")).CarePage,
                    }),
                  },
                ],
              },
              {
                element: <RequireAuth role="doctor" />,
                children: [
                  {
                    path: "schedule",
                    lazy: async () => ({
                      Component: (await import("../pages/app/sections.tsx")).SchedulePage,
                    }),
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

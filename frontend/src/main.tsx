import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { z } from "zod";
import { Providers } from "./app/Providers.tsx";
import { createRouter } from "./app/router.tsx";
import "./index.css";

// Zod tests whether it may compile validators with eval. The Content-Security-Policy forbids
// eval, so skip the test (and the violation it would report) and validate without it.
z.config({ jitless: true });

const router = createRouter();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);

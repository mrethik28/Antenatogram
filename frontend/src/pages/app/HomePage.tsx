import { useUser } from "../../auth/context.ts";
import { PatientsPage } from "./doctor/PatientsPage.tsx";
import { PatientHomePage } from "./patient/HomePage.tsx";

/** /app: a patient's summary, or a doctor's patient list. */
export function HomePage() {
  return useUser().role === "doctor" ? <PatientsPage /> : <PatientHomePage />;
}

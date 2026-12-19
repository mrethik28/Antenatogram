import type {
  AccessLogEntry,
  Appointment,
  DocumentMeta,
  HistoryItem,
  LinkedDoctor,
  Measurement,
  PatientOverview,
  PatientSummary,
  Pregnancy,
  Profile,
} from "@antenatogram/shared";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { api, type RequestOptions } from "./api.ts";

/** Every cached query, by what it holds. Mutations name the ones they make stale. */
export const keys = {
  profile: ["profile"] as const,
  overview: (patientId: string) => ["overview", patientId] as const,
  pregnancies: (patientId: string) => ["pregnancies", patientId] as const,
  measurements: (pregnancyId: string) => ["measurements", pregnancyId] as const,
  myAppointments: ["appointments", "mine"] as const,
  patientAppointments: (patientId: string) => ["appointments", "patient", patientId] as const,
  appointments: ["appointments"] as const,
  documents: (patientId: string) => ["documents", patientId] as const,
  history: (patientId: string) => ["history", patientId] as const,
  doctors: ["doctors"] as const,
  accessLog: ["access-log"] as const,
  patients: (q = "") => ["patients", q] as const,
  allPatients: ["patients"] as const,
};

const get =
  <T>(path: string, query?: RequestOptions["query"]) =>
  ({ signal }: { signal: AbortSignal }) =>
    api<T>(path, { signal, query });

export const useProfile = () =>
  useQuery({ queryKey: keys.profile, queryFn: get<Profile>("/me/profile") });

export const useOverview = (patientId: string) =>
  useQuery({
    queryKey: keys.overview(patientId),
    queryFn: get<PatientOverview>(`/patients/${patientId}/overview`),
  });

export const usePregnancies = (patientId: string) =>
  useQuery({
    queryKey: keys.pregnancies(patientId),
    queryFn: get<Pregnancy[]>(`/patients/${patientId}/pregnancies`),
  });

export const useMeasurements = (pregnancyId: string | undefined) =>
  useQuery({
    queryKey: keys.measurements(pregnancyId ?? "none"),
    queryFn: get<Measurement[]>(`/pregnancies/${pregnancyId}/measurements`),
    enabled: Boolean(pregnancyId),
  });

export const useMyAppointments = () =>
  useQuery({ queryKey: keys.myAppointments, queryFn: get<Appointment[]>("/appointments") });

export const usePatientAppointments = (patientId: string) =>
  useQuery({
    queryKey: keys.patientAppointments(patientId),
    queryFn: get<Appointment[]>(`/patients/${patientId}/appointments`),
  });

export const useDocuments = (patientId: string) =>
  useQuery({
    queryKey: keys.documents(patientId),
    queryFn: get<DocumentMeta[]>(`/patients/${patientId}/documents`),
  });

export const useHistory = (patientId: string) =>
  useQuery({
    queryKey: keys.history(patientId),
    queryFn: get<HistoryItem[]>(`/patients/${patientId}/history`),
  });

export const useDoctors = () =>
  useQuery({ queryKey: keys.doctors, queryFn: get<LinkedDoctor[]>("/me/doctors") });

export const useAccessLog = () =>
  useQuery({ queryKey: keys.accessLog, queryFn: get<AccessLogEntry[]>("/me/access-log") });

export const usePatients = (q: string) =>
  useQuery({
    queryKey: keys.patients(q),
    queryFn: get<PatientSummary[]>("/patients", { q }),
    // Keep showing the last results while a new search loads, instead of flashing a skeleton.
    placeholderData: keepPreviousData,
  });

/**
 * A change to the API. On success, the named queries refetch so every screen agrees.
 * Errors are left to the caller (forms show them next to the fields).
 */
export function useApiMutation<TInput, TResult = void>(
  request: (input: TInput) => { path: string } & RequestOptions,
  stale: (input: TInput, result: TResult) => QueryKey[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TInput) => {
      const { path, ...options } = request(input);
      return api<TResult>(path, options);
    },
    onSuccess: (result, input) =>
      Promise.all(
        stale(input, result).map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
}

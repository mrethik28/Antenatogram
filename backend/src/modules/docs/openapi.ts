import * as shared from "@antenatogram/shared";
import { z } from "zod";

type Method = "get" | "post" | "patch" | "delete";
interface Route {
  method: Method;
  path: string;
  tag: string;
  summary: string;
  /** Who can call it; "public" needs no token. */
  who: "public" | "anyone" | "patient" | "doctor" | "patient or linked doctor";
  body?: z.ZodType;
  query?: z.ZodObject;
  multipart?: boolean;
  status?: number;
}

const R = (
  method: Method,
  path: string,
  tag: string,
  who: Route["who"],
  summary: string,
  extra: Partial<Route> = {},
): Route => ({ method, path, tag, who, summary, ...extra });

/** Every route the API serves. Request bodies come from the schemas the routes validate with. */
export const ROUTES: Route[] = [
  R("post", "/auth/register", "Auth", "public", "Create an account and email a confirmation link", {
    body: shared.RegisterSchema,
    status: 202,
  }),
  R(
    "post",
    "/auth/verify-email",
    "Auth",
    "public",
    "Confirm an email address with the emailed token",
    { body: shared.VerifyEmailSchema, status: 204 },
  ),
  R("post", "/auth/verify-email/resend", "Auth", "public", "Email a new confirmation link", {
    body: shared.EmailOnlySchema,
    status: 202,
  }),
  R("post", "/auth/login", "Auth", "public", "Log in; sets the refresh-token cookie", {
    body: shared.LoginSchema,
  }),
  R("post", "/auth/refresh", "Auth", "public", "Swap the refresh-token cookie for a new session"),
  R("post", "/auth/logout", "Auth", "public", "End this session", { status: 204 }),
  R("post", "/auth/logout-all", "Auth", "anyone", "End every session", { status: 204 }),
  R("post", "/auth/password/forgot", "Auth", "public", "Email a password-reset link", {
    body: shared.EmailOnlySchema,
    status: 202,
  }),
  R("post", "/auth/password/reset", "Auth", "public", "Set a new password with the emailed token", {
    body: shared.ResetPasswordSchema,
    status: 204,
  }),
  R("post", "/auth/password/change", "Auth", "anyone", "Change password; logs out other sessions", {
    body: shared.ChangePasswordSchema,
    status: 204,
  }),

  R("get", "/me", "Me", "anyone", "The signed-in user"),
  R("get", "/me/profile", "Me", "anyone", "The signed-in user's profile"),
  R("patch", "/me/profile", "Me", "anyone", "Update the profile (patient or doctor fields)", {
    body: z.union([shared.UpdatePatientProfileSchema, shared.UpdateDoctorProfileSchema]),
  }),

  R(
    "post",
    "/me/invite-codes",
    "Care team",
    "patient",
    "Create a one-time code for a doctor (replaces any unused one)",
    { status: 201 },
  ),
  R("get", "/me/doctors", "Care team", "patient", "Doctors who can see my records"),
  R(
    "delete",
    "/me/doctors/{doctorId}",
    "Care team",
    "patient",
    "Stop sharing my records with a doctor",
    { status: 204 },
  ),
  R(
    "get",
    "/me/access-log",
    "Care team",
    "patient",
    "When doctors viewed or changed my records (latest 100)",
  ),
  R("post", "/care-links", "Care team", "doctor", "Link with a patient using their code", {
    body: shared.RedeemInviteSchema,
    status: 201,
  }),
  R("get", "/patients", "Care team", "doctor", "My linked patients", {
    query: shared.PatientSearchSchema,
  }),

  R(
    "get",
    "/patients/{patientId}/overview",
    "Pregnancies",
    "patient or linked doctor",
    "Profile, active pregnancy, latest readings, next appointment",
  ),
  R(
    "get",
    "/patients/{patientId}/pregnancies",
    "Pregnancies",
    "patient or linked doctor",
    "All pregnancies, newest first",
  ),
  R(
    "post",
    "/patients/{patientId}/pregnancies",
    "Pregnancies",
    "patient or linked doctor",
    "Start a pregnancy (one active at a time)",
    { body: shared.CreatePregnancySchema, status: 201 },
  ),
  R(
    "patch",
    "/pregnancies/{pregnancyId}",
    "Pregnancies",
    "patient or linked doctor",
    "Update a pregnancy, or record how it ended",
    { body: shared.UpdatePregnancySchema },
  ),

  R(
    "get",
    "/pregnancies/{pregnancyId}/measurements",
    "Measurements",
    "patient or linked doctor",
    "Readings, oldest first",
    { query: shared.MeasurementQuerySchema },
  ),
  R(
    "post",
    "/pregnancies/{pregnancyId}/measurements",
    "Measurements",
    "patient or linked doctor",
    "Add a reading (ultrasound measurements: doctors only)",
    { body: shared.CreateMeasurementSchema, status: 201 },
  ),
  R(
    "patch",
    "/measurements/{measurementId}",
    "Measurements",
    "patient or linked doctor",
    "Change a reading you recorded",
    { body: shared.UpdateMeasurementSchema },
  ),
  R(
    "delete",
    "/measurements/{measurementId}",
    "Measurements",
    "patient or linked doctor",
    "Delete a reading you recorded",
    { status: 204 },
  ),

  R(
    "get",
    "/appointments",
    "Appointments",
    "anyone",
    "My appointments (a doctor's schedule, or a patient's visits)",
    { query: shared.AppointmentQuerySchema },
  ),
  R(
    "get",
    "/patients/{patientId}/appointments",
    "Appointments",
    "patient or linked doctor",
    "A patient's appointments",
  ),
  R(
    "post",
    "/patients/{patientId}/appointments",
    "Appointments",
    "doctor",
    "Book an appointment with a linked patient",
    { body: shared.CreateAppointmentSchema, status: 201 },
  ),
  R(
    "patch",
    "/appointments/{appointmentId}",
    "Appointments",
    "anyone",
    "Update (booking doctor) or cancel (patient)",
    { body: shared.UpdateAppointmentSchema },
  ),

  R(
    "get",
    "/patients/{patientId}/documents",
    "Documents",
    "patient or linked doctor",
    "Uploaded scans, reports and prescriptions",
  ),
  R(
    "post",
    "/patients/{patientId}/documents",
    "Documents",
    "patient or linked doctor",
    "Upload a PDF, JPEG or PNG of up to 10 MB",
    { body: shared.UploadDocumentSchema, multipart: true, status: 201 },
  ),
  R(
    "get",
    "/documents/{documentId}/file",
    "Documents",
    "patient or linked doctor",
    "The file itself; add ?download=1 to download it",
  ),
  R(
    "delete",
    "/documents/{documentId}",
    "Documents",
    "patient or linked doctor",
    "Delete (the patient, or the doctor who uploaded it)",
    { status: 204 },
  ),

  R(
    "get",
    "/patients/{patientId}/history",
    "Medical history",
    "patient or linked doctor",
    "Illnesses, surgeries, allergies, medications, previous pregnancies",
  ),
  R("post", "/patients/{patientId}/history", "Medical history", "patient", "Add a history item", {
    body: shared.CreateHistoryItemSchema,
    status: 201,
  }),
  R("patch", "/history/{itemId}", "Medical history", "patient", "Update a history item", {
    body: shared.UpdateHistoryItemSchema,
  }),
  R("delete", "/history/{itemId}", "Medical history", "patient", "Delete a history item", {
    status: 204,
  }),
];

const jsonSchema = (schema: z.ZodType) =>
  z.toJSONSchema(schema, { io: "input", unrepresentable: "any", target: "openapi-3.0" });

const errorSchema = {
  type: "object",
  properties: {
    error: {
      type: "object",
      required: ["code", "message"],
      properties: {
        code: { type: "string", enum: [...shared.ERROR_CODES] },
        message: { type: "string" },
        fields: { type: "object", additionalProperties: { type: "string" } },
      },
    },
  },
};

export function buildOpenApi() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of ROUTES) {
    const pathParams = [...route.path.matchAll(/\{(\w+)\}/g)].map((m) => ({
      name: m[1],
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
    }));
    const queryParams = route.query
      ? Object.entries(jsonSchema(route.query).properties ?? {}).map(([name, schema]) => ({
          name,
          in: "query",
          required: false,
          schema,
        }))
      : [];
    const body = route.body && {
      required: true,
      content: route.multipart
        ? {
            "multipart/form-data": {
              schema: {
                ...jsonSchema(route.body),
                properties: {
                  ...(jsonSchema(route.body).properties ?? {}),
                  file: { type: "string", format: "binary" },
                },
              },
            },
          }
        : { "application/json": { schema: jsonSchema(route.body) } },
    };
    const status = String(route.status ?? 200);
    (paths[route.path] ??= {})[route.method] = {
      tags: [route.tag],
      summary: route.summary,
      description: `Who can call it: ${route.who}.`,
      security: route.who === "public" ? [] : [{ bearer: [] }],
      parameters: [...pathParams, ...queryParams],
      ...(body ? { requestBody: body } : {}),
      responses: {
        [status]: { description: status === "204" ? "Done" : "Success" },
        default: {
          description: "An error",
          content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
        },
      },
    };
  }

  return {
    openapi: "3.0.3",
    info: {
      title: "Antenatogram API",
      version: "1.0.0",
      description:
        "Pregnancy records for patients and their doctors. Log in with `POST /auth/login`, then send the `accessToken` as `Authorization: Bearer <token>`. Response shapes are the TypeScript types in `shared/src/api.ts`.",
    },
    servers: [{ url: "/api/v1" }],
    components: {
      securitySchemes: { bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
      schemas: { Error: errorSchema },
    },
    paths,
  };
}

import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "./api.ts";

/**
 * Put the API's per-field errors on the form's fields. Returns the message to show above the
 * form, or null when every problem belongs to a field.
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldNames: readonly Path<T>[],
): string | null {
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  const unplaced = Object.entries(error.fields).filter(([field, message]) => {
    if (!fieldNames.includes(field as Path<T>)) return true;
    setError(field as Path<T>, { type: "server", message });
    return false;
  });
  return Object.keys(error.fields).length > 0 && unplaced.length === 0 ? null : error.message;
}

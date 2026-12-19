import type { Profile } from "@antenatogram/shared";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api.ts";
import { keys } from "../../lib/queries.ts";
import { updateSessionUser } from "../../lib/session.ts";

/** Save the profile, then show the new name everywhere at once. */
export function useSaveProfile() {
  const queryClient = useQueryClient();
  return async (body: unknown) => {
    const profile = await api<Profile>("/me/profile", { method: "PATCH", body });
    queryClient.setQueryData(keys.profile, profile);
    updateSessionUser({ fullName: profile.fullName });
    // The name appears in lists and visits too.
    await queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "profile" });
  };
}

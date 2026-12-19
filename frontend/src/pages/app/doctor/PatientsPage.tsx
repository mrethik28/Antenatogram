import { Search, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { PageHeader } from "../../../components/layout/PageHeader.tsx";
import { Button } from "../../../components/ui/Button.tsx";
import { Card } from "../../../components/ui/Card.tsx";
import { ErrorState } from "../../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../../components/ui/Feedback.tsx";
import { Input } from "../../../components/ui/Input.tsx";
import { Modal } from "../../../components/ui/Modal.tsx";
import { LinkPatientForm } from "../../../features/patients/LinkPatientForm.tsx";
import { PatientList } from "../../../features/patients/PatientList.tsx";
import { usePatients } from "../../../lib/queries.ts";
import { useTitle } from "../../../lib/useTitle.ts";

/** A doctor's home: their patients, searchable, and a way to add one with a code. */
export function PatientsPage() {
  useTitle("Patients");
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [text, setText] = useState(q);
  const [adding, setAdding] = useState(false);
  const query = usePatients(q);

  // Search as the doctor types, once they pause, and keep it in the URL.
  useEffect(() => {
    const id = setTimeout(() => {
      const next = text.trim();
      if (next !== q) setParams(next ? { q: next } : {}, { replace: true });
    }, 250);
    return () => clearTimeout(id);
  }, [text, q, setParams]);

  const addButton = (
    <Button onClick={() => setAdding(true)}>
      <UserPlus className="size-4" aria-hidden />
      Add a patient
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Patients"
        description="Everyone who has shared their records with you."
        action={addButton}
      />
      <div className="relative mb-4">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-faint"
          aria-hidden
        />
        <Input
          type="search"
          aria-label="Search patients by name or email"
          placeholder="Search by name or email"
          className="pl-10"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      {query.isPending ? (
        <LoadingRegion label="Loading patients">
          <Skeleton className="h-48" />
        </LoadingRegion>
      ) : query.isError ? (
        <ErrorState error={query.error} retry={query.refetch} what="your patients" />
      ) : query.data.length === 0 ? (
        <Card>
          {q ? (
            <EmptyState icon={Search} title={`No patients match "${q}"`}>
              Try part of their name or email.
            </EmptyState>
          ) : (
            <EmptyState icon={Users} title="No patients yet" action={addButton}>
              Ask your patient for the invite code in their app under My care, then add them here.
            </EmptyState>
          )}
        </Card>
      ) : (
        <Card
          className={
            query.isPlaceholderData ? "opacity-60 transition-opacity" : "transition-opacity"
          }
        >
          <p className="sr-only" aria-live="polite">
            {query.data.length} {query.data.length === 1 ? "patient" : "patients"}
          </p>
          <PatientList patients={query.data} />
        </Card>
      )}
      <Modal
        open={adding}
        onOpenChange={setAdding}
        title="Add a patient"
        description="Enter the invite code your patient gave you."
      >
        {adding && <LinkPatientForm onDone={() => setAdding(false)} />}
      </Modal>
    </>
  );
}

import {
  DOCUMENT_KINDS,
  type DocumentKind,
  type DocumentMeta,
  type Role,
} from "@antenatogram/shared";
import { useQueryClient } from "@tanstack/react-query";
import { FileImage, FileText, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { Badge } from "../../components/ui/Badge.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Card, CardHeader } from "../../components/ui/Card.tsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.tsx";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";
import { Modal } from "../../components/ui/Modal.tsx";
import { TabPanel, Tabs } from "../../components/ui/Tabs.tsx";
import { api } from "../../lib/api.ts";
import { formatBytes, formatDay } from "../../lib/format.ts";
import { keys, useDocuments } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";
import { DocumentViewer } from "./DocumentViewer.tsx";
import { KIND_LABEL, KIND_PLURAL } from "./model.ts";
import { UploadForm } from "./UploadForm.tsx";

type Filter = "all" | DocumentKind;

/** A patient's documents: upload, view, download, and delete where allowed. */
export function DocumentsPanel({
  patientId,
  viewer,
  userId,
}: {
  patientId: string;
  viewer: Role;
  userId: string;
}) {
  const query = useDocuments(patientId);
  const [filter, setFilter] = useState<Filter>("all");
  const [uploading, setUploading] = useState(false);
  const [viewing, setViewing] = useState<DocumentMeta | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  if (query.isPending)
    return (
      <LoadingRegion label="Loading documents">
        <Skeleton className="h-64" />
      </LoadingRegion>
    );
  if (query.isError)
    return <ErrorState error={query.error} retry={query.refetch} what="documents" />;

  const docs = query.data;
  const shown = filter === "all" ? docs : docs.filter((d) => d.kind === filter);
  // Patients can delete any of their documents; doctors only the ones they uploaded.
  const canDelete = (d: DocumentMeta) => viewer === "patient" || d.uploadedBy?.id === userId;

  async function remove(doc: DocumentMeta) {
    await api(`/documents/${doc.id}`, { method: "DELETE" });
    await queryClient.invalidateQueries({ queryKey: keys.documents(patientId) });
    toast.show("Document deleted");
  }

  const uploadButton = (
    <Button size="sm" onClick={() => setUploading(true)}>
      <Upload className="size-4" aria-hidden />
      Upload
    </Button>
  );

  return (
    <>
      {docs.length === 0 ? (
        <Card>
          <EmptyState icon={FileText} title="No documents yet" action={uploadButton}>
            {viewer === "patient"
              ? "Upload scan reports, test results and prescriptions, or take a photo of a paper copy."
              : "Upload reports for this patient, or ask them to add theirs."}
          </EmptyState>
        </Card>
      ) : (
        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as Filter)}
          label="Document type"
          tabs={[
            { value: "all", label: "All", count: docs.length },
            ...DOCUMENT_KINDS.filter((k) => docs.some((d) => d.kind === k)).map((k) => ({
              value: k,
              label: KIND_PLURAL[k],
              count: docs.filter((d) => d.kind === k).length,
            })),
          ]}
        >
          <TabPanel value={filter}>
            <Card>
              <CardHeader
                title={filter === "all" ? "All documents" : KIND_PLURAL[filter]}
                action={uploadButton}
              />
              <ul className="divide-y divide-line">
                {shown.map((d) => {
                  const Icon = d.mimeType === "application/pdf" ? FileText : FileImage;
                  return (
                    <li key={d.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setViewing(d)}
                          className="block max-w-full truncate text-left font-medium text-ink hover:text-brand-700 hover:underline"
                        >
                          {d.title}
                        </button>
                        <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
                          <Badge>{KIND_LABEL[d.kind]}</Badge>
                          <span>{formatDay(d.createdAt)}</span>
                          <span>{formatBytes(d.sizeBytes)}</span>
                          {d.uploadedBy && d.uploadedBy.id !== userId && (
                            <span>by {d.uploadedBy.fullName}</span>
                          )}
                        </p>
                      </div>
                      {canDelete(d) && (
                        <ConfirmDialog
                          title="Delete this document?"
                          description={`"${d.title}" will be deleted for you and your doctors. This can't be undone.`}
                          confirmLabel="Delete document"
                          onConfirm={() => remove(d)}
                          trigger={
                            <Button variant="ghost" size="sm" aria-label={`Delete ${d.title}`}>
                              <Trash2 className="size-4" aria-hidden />
                            </Button>
                          }
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          </TabPanel>
        </Tabs>
      )}

      <Modal open={uploading} onOpenChange={setUploading} title="Upload a document">
        {uploading && <UploadForm patientId={patientId} onDone={() => setUploading(false)} />}
      </Modal>
      <Modal
        open={viewing !== null}
        onOpenChange={(o) => !o && setViewing(null)}
        title={viewing?.title ?? ""}
        description={
          viewing ? `${KIND_LABEL[viewing.kind]} · ${formatDay(viewing.createdAt)}` : undefined
        }
        wide
      >
        {viewing && <DocumentViewer document={viewing} />}
      </Modal>
    </>
  );
}

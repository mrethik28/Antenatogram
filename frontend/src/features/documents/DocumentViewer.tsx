import type { DocumentMeta } from "@antenatogram/shared";
import { useQuery } from "@tanstack/react-query";
import { Download, ExternalLink } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Button } from "../../components/ui/Button.tsx";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";
import { apiBlob } from "../../lib/api.ts";

/**
 * Shows a document. Files need the access token, so they're fetched rather than linked, and
 * shown from a temporary local URL that's released when the viewer closes. Not cached: a
 * health record shouldn't linger in memory after it's closed.
 */
export function DocumentViewer({ document: doc }: { document: DocumentMeta }) {
  const file = useQuery({
    queryKey: ["document-file", doc.id],
    queryFn: ({ signal }) => apiBlob(`/documents/${doc.id}/file`, { signal }),
    gcTime: 0,
    staleTime: Infinity,
  });
  const url = useMemo(() => (file.data ? URL.createObjectURL(file.data) : null), [file.data]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  if (file.isPending)
    return (
      <LoadingRegion label="Loading document">
        <Skeleton className="h-[60dvh]" />
      </LoadingRegion>
    );
  if (file.isError || !url)
    return <ErrorState error={file.error} retry={file.refetch} what="the document" />;

  const isPdf = doc.mimeType === "application/pdf";
  return (
    <div>
      {isPdf ? (
        <iframe
          src={url}
          title={doc.title}
          className="h-[60dvh] w-full rounded-md border border-line bg-subtle"
        />
      ) : (
        <img
          src={url}
          alt={doc.title}
          className="mx-auto max-h-[60dvh] w-auto rounded-md border border-line"
        />
      )}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button asChild variant="secondary">
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="size-4" aria-hidden />
            Open in a new tab
          </a>
        </Button>
        <Button asChild>
          <a href={url} download={doc.fileName}>
            <Download className="size-4" aria-hidden />
            Download
          </a>
        </Button>
      </div>
    </div>
  );
}

import {
  DOCUMENT_KINDS,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MIME_TYPES,
  UploadDocumentSchema,
  type DocumentKind,
  type DocumentMeta,
} from "@antenatogram/shared";
import { Camera, FileUp, Paperclip } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Select } from "../../components/ui/Controls.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { ModalActions } from "../../components/ui/Modal.tsx";
import { api } from "../../lib/api.ts";
import { formatBytes } from "../../lib/format.ts";
import { applyApiError, parseInto } from "../../lib/forms.ts";
import { keys } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";
import { useQueryClient } from "@tanstack/react-query";
import { KIND_LABEL, titleFromFileName } from "./model.ts";

interface Values {
  kind: DocumentKind;
  title: string;
}

/** Quick checks before uploading; the API checks the file's actual contents again. */
function checkFile(file: File): string | null {
  if (file.size === 0) return "That file is empty.";
  if (file.size > DOCUMENT_MAX_BYTES)
    return `That file is ${formatBytes(file.size)}. The limit is 10 MB.`;
  if (file.type && !(DOCUMENT_MIME_TYPES as readonly string[]).includes(file.type))
    return "Upload a PDF, JPEG or PNG file.";
  return null;
}

export function UploadForm({ patientId, onDone }: { patientId: string; onDone: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const fileHelpId = useId();
  const form = useForm<Values>({ defaultValues: { kind: "report", title: "" } });
  const { errors, isSubmitting } = form.formState;

  function pick(chosen: File | undefined) {
    if (!chosen) return;
    const error = checkFile(chosen);
    setFileError(error);
    setFile(error ? null : chosen);
    if (!error && !form.getValues("title")) {
      form.setValue(
        "title",
        chosen.type.startsWith("image/") && /^(IMG|PXL|image)/i.test(chosen.name)
          ? ""
          : titleFromFileName(chosen.name),
      );
    }
  }

  const onSubmit = form.handleSubmit(async (v) => {
    setProblem(null);
    if (!file) {
      setFileError("Choose a file or take a photo.");
      return;
    }
    const fields = parseInto(UploadDocumentSchema, v, form.setError);
    if (!fields) return;
    const body = new FormData();
    body.set("kind", fields.kind);
    body.set("title", fields.title);
    body.set("file", file);
    try {
      await api<DocumentMeta>(`/patients/${patientId}/documents`, { method: "POST", body });
      await queryClient.invalidateQueries({ queryKey: keys.documents(patientId) });
      toast.show("Document uploaded");
      onDone();
    } catch (err) {
      setProblem(applyApiError(err, form.setError, ["kind", "title"]));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {problem && <Alert tone="danger">{problem}</Alert>}

      <fieldset aria-describedby={fileHelpId}>
        <legend className="mb-1.5 text-sm font-medium text-ink">File</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {/* On phones, open the camera directly. */}
          <Button
            variant="secondary"
            className="sm:hidden"
            onClick={() => cameraInput.current?.click()}
          >
            <Camera className="size-5" aria-hidden />
            Take a photo
          </Button>
          <Button
            variant="secondary"
            className="sm:col-span-2"
            onClick={() => fileInput.current?.click()}
          >
            <FileUp className="size-5" aria-hidden />
            Choose a file
          </Button>
        </div>
        <input
          ref={cameraInput}
          type="file"
          accept="image/jpeg,image/png"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <input
          ref={fileInput}
          type="file"
          accept={DOCUMENT_MIME_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <div id={fileHelpId} className="mt-2 text-sm" aria-live="polite">
          {fileError ? (
            <p className="text-danger">{fileError}</p>
          ) : file ? (
            <p className="flex items-center gap-1.5 text-ink">
              <Paperclip className="size-4 text-ink-muted" aria-hidden />
              <span className="truncate">{file.name}</span>
              <span className="shrink-0 text-ink-muted">· {formatBytes(file.size)}</span>
            </p>
          ) : (
            <p className="text-ink-faint">PDF, JPEG or PNG, up to 10 MB.</p>
          )}
        </div>
      </fieldset>

      <Field label="Title" error={errors.title?.message}>
        <Input placeholder="For example, Anomaly scan report" {...form.register("title")} />
      </Field>
      <Field label="Type" error={errors.kind?.message}>
        <Select {...form.register("kind")}>
          {DOCUMENT_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </Select>
      </Field>
      <ModalActions>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Upload
        </Button>
      </ModalActions>
    </form>
  );
}

import {
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MIME_TYPES,
  UploadDocumentSchema,
  type DocumentMeta,
} from "@antenatogram/shared";
import { count, desc, eq } from "drizzle-orm";
import { Router, type RequestHandler } from "express";
import { fileTypeFromBuffer } from "file-type";
import multer from "multer";
import { randomUUID } from "node:crypto";
import type { Db } from "../../db/client.ts";
import { documents, users, type DocumentRow } from "../../db/schema.ts";
import { newId } from "../../lib/crypto.ts";
import { forbidden, HttpError, notFound } from "../../lib/errors.ts";
import { idParam } from "../../lib/params.ts";
import type { FileStorage } from "../../lib/storage.ts";
import { authOf } from "../../middleware/auth.ts";
import type { Access } from "../access.ts";

export const MAX_DOCUMENTS_PER_PATIENT = 200;

const invalidFile = (message: string) =>
  new HttpError(400, "VALIDATION_ERROR", "Check the highlighted fields.", { file: message });

/** Accept one file of up to 10 MB, held in memory so its contents can be checked before saving. */
const receiveFile: RequestHandler = (req, res, next) => {
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: DOCUMENT_MAX_BYTES, files: 1, fields: 5, fieldSize: 1024, parts: 7 },
  }).single("file")(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      return next(
        err.code === "LIMIT_FILE_SIZE"
          ? new HttpError(413, "PAYLOAD_TOO_LARGE", "Files can be up to 10 MB.")
          : invalidFile("Upload one file in the 'file' field."),
      );
    }
    next(err);
  });
};

/** A file name safe to show and to put in a header: no paths or control characters. */
function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  // Drop control characters and quotes, which could break the Content-Disposition header.
  const cleaned = [...base]
    .filter((c) => c >= " " && c !== "\u007f" && c !== '"')
    .join("")
    .trim()
    .slice(0, 255);
  return cleaned || "document";
}

function toDocument(
  row: DocumentRow,
  uploader: {
    id: string | null;
    fullName: string | null;
    role: "patient" | "doctor" | null;
  } | null,
): DocumentMeta {
  return {
    id: row.id,
    patientId: row.patientId,
    kind: row.kind,
    title: row.title,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    uploadedBy:
      uploader?.id && uploader.fullName && uploader.role
        ? { id: uploader.id, fullName: uploader.fullName, role: uploader.role }
        : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function documentRoutes(deps: { db: Db; access: Access; storage: FileStorage }) {
  const { db, access, storage } = deps;
  const router = Router();

  function selectDocuments() {
    return db
      .select({
        d: documents,
        uploader: { id: users.id, fullName: users.fullName, role: users.role },
      })
      .from(documents)
      .leftJoin(users, eq(users.id, documents.uploadedBy));
  }

  async function load(id: string) {
    const [row] = await selectDocuments().where(eq(documents.id, id));
    if (!row) throw notFound();
    return row;
  }

  router.get("/patients/:patientId/documents", async (req, res) => {
    const patientId = idParam(req, "patientId");
    await access.assertPatient(authOf(req), patientId, "viewed_records");
    const rows = await selectDocuments()
      .where(eq(documents.patientId, patientId))
      .orderBy(desc(documents.createdAt));
    res.json(rows.map((r) => toDocument(r.d, r.uploader)));
  });

  router.post(
    "/patients/:patientId/documents",
    // Check access before accepting up to 10 MB from the caller.
    async (req, _res, next) => {
      await access.assertPatient(authOf(req), idParam(req, "patientId"), "added_record");
      next();
    },
    receiveFile,
    async (req, res) => {
      const auth = authOf(req);
      const patientId = idParam(req, "patientId");
      const fields = UploadDocumentSchema.parse(req.body ?? {});
      const file = req.file;
      if (!file || file.size === 0) throw invalidFile("Choose a file to upload.");

      // Trust the bytes, not the name or the browser's claimed type.
      const detected = await fileTypeFromBuffer(file.buffer);
      const mimeType = detected?.mime;
      if (!mimeType || !(DOCUMENT_MIME_TYPES as readonly string[]).includes(mimeType)) {
        throw invalidFile("Upload a PDF, JPEG or PNG file.");
      }

      const [{ total } = { total: 0 }] = await db
        .select({ total: count() })
        .from(documents)
        .where(eq(documents.patientId, patientId));
      if (total >= MAX_DOCUMENTS_PER_PATIENT) {
        throw new HttpError(409, "CONFLICT", "This patient has reached the limit on documents.");
      }

      const id = newId();
      const storageKey = randomUUID();
      await storage.save(storageKey, file.buffer);
      try {
        await db.insert(documents).values({
          id,
          patientId,
          uploadedBy: auth.userId,
          kind: fields.kind,
          title: fields.title,
          fileName: cleanFileName(file.originalname),
          mimeType,
          sizeBytes: file.size,
          storageKey,
        });
      } catch (err) {
        await storage.remove(storageKey);
        throw err;
      }
      const row = await load(id);
      res.status(201).json(toDocument(row.d, row.uploader));
    },
  );

  /** The file itself. `?download=1` asks the browser to save it instead of showing it. */
  router.get("/documents/:documentId/file", async (req, res, next) => {
    const { d } = await load(idParam(req, "documentId"));
    await access.assertPatient(authOf(req), d.patientId, "opened_document");

    const disposition = req.query.download === "1" ? "attachment" : "inline";
    const asciiName = d.fileName.replace(/[^\x20-\x7e]/g, "_");
    res.set({
      "Content-Type": d.mimeType,
      "Content-Length": String(d.sizeBytes),
      "Content-Disposition": `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(d.fileName)}`,
      "Cache-Control": "private, no-store",
    });
    const stream = storage.open(d.storageKey);
    stream.on("error", (err) => {
      if (res.headersSent) return res.destroy(err);
      next(
        (err as NodeJS.ErrnoException).code === "ENOENT" ? notFound("The file is missing.") : err,
      );
    });
    stream.pipe(res);
  });

  /** The patient can delete any of their documents; a doctor only ones they uploaded. */
  router.delete("/documents/:documentId", async (req, res) => {
    const auth = authOf(req);
    const { d } = await load(idParam(req, "documentId"));
    await access.assertPatient(auth, d.patientId, "changed_record");
    if (auth.role === "doctor" && d.uploadedBy !== auth.userId) {
      throw forbidden("You can only delete documents you uploaded.");
    }
    await db.delete(documents).where(eq(documents.id, d.id));
    await storage.remove(d.storageKey);
    res.status(204).end();
  });

  return router;
}

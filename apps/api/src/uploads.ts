// POST /api/uploads (Prompt 40): upload your own dead app. The zip is checked here (zip-slip,
// sizes, file types, a real DOS program) before anything is stored; then the project is created
// and the worker virus-scans the zip and builds its js-dos bundle before the pipeline runs. The
// uploaded program never runs anywhere but inside the emulator.
import { createHash } from 'node:crypto';
import multipart from '@fastify/multipart';
import { eq, projects, uploads as uploadsTable, type Db } from '@afterlife/db';
import { DEAD_APP_LIMITS, isDosTime, unpackDeadApp } from '@afterlife/emulator';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { LIVE_PAUSED_MESSAGE, type Pipeline, type Project } from './projects';

export type NewUpload = {
  fileName: string;
  zip: Uint8Array;
  executable: string;
  name: string;
  dosTime: string | null;
};

export interface UploadStore {
  /** Creates the project and its upload row together. */
  create(u: NewUpload): Promise<Project>;
  /** The js-dos bundle, once the virus scan found the upload clean; null before (Prompt 82). */
  bundle(projectId: string): Promise<Uint8Array | null>;
}

export class PgUploadStore implements UploadStore {
  constructor(private readonly db: Db) {}
  async bundle(projectId: string): Promise<Uint8Array | null> {
    const [u] = await this.db
      .select({ status: uploadsTable.status, bundle: uploadsTable.bundle })
      .from(uploadsTable)
      .where(eq(uploadsTable.projectId, projectId));
    return u?.status === 'clean' && u.bundle ? new Uint8Array(u.bundle) : null;
  }

  create(u: NewUpload): Promise<Project> {
    return this.db.transaction(async (tx) => {
      const [p] = await tx
        .insert(projects)
        .values({ name: u.name, source: 'upload', sourceApp: u.fileName, dosTime: u.dosTime })
        .returning();
      await tx.insert(uploadsTable).values({
        projectId: p!.id,
        fileName: u.fileName,
        sha256: createHash('sha256').update(u.zip).digest('hex'),
        size: u.zip.length,
        executable: u.executable,
        zip: u.zip,
      });
      return {
        id: p!.id,
        name: p!.name,
        source: p!.source,
        sourceApp: p!.sourceApp,
        status: p!.status,
        mode: p!.mode,
        dosTime: p!.dosTime,
        createdAt: p!.createdAt.toISOString(),
      };
    });
  }
}

/** Only letters, digits, spaces, dots, dashes and underscores; never a path. */
export function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).at(-1) ?? '';
  const clean = base
    .replace(/[^\w .-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
  return clean.replace(/^\.+/, '') || 'upload.zip';
}

type UploadError = { error: string; message: string; programs?: string[] };

export function uploadRoutes(
  store: UploadStore | undefined,
  pipeline: Pipeline | undefined,
  /** liveRaises false: the kill switch is on, and no upload is taken (it would raise live). */
  opts: { createPerMinute: number; liveRaises?: boolean },
) {
  return async (app: FastifyInstance) => {
    await app.register(multipart, {
      // The zip and, at most, which program starts the app.
      limits: { fileSize: DEAD_APP_LIMITS.maxZipBytes, files: 1, fields: 2 },
    });

    // The uploaded app's js-dos bundle, for a séance in the browser (Prompt 82). Only once the
    // virus scan found it clean; the program still runs nowhere but inside the emulator.
    app.get<{ Params: { id: string } }>('/api/uploads/:id/bundle', async (req, reply) => {
      if (!z.uuid().safeParse(req.params.id).success)
        return reply.code(400).send({ error: 'BAD_ID', message: 'Not a project id' });
      if (!store)
        return reply.code(503).send({
          error: 'NO_DATABASE',
          message: 'This API has no database, so it keeps no uploaded app',
        });
      const bundle = await store.bundle(req.params.id);
      if (!bundle)
        return reply.code(404).send({
          error: 'NOT_READY',
          message: 'No uploaded app here that the virus scan found clean',
        });
      return reply
        .type('application/zip')
        .header('cache-control', 'private, max-age=300')
        .header('x-content-type-options', 'nosniff')
        .send(Buffer.from(bundle));
    });

    app.post(
      '/api/uploads',
      {
        config: { rateLimit: { max: opts.createPerMinute, timeWindow: '1 minute' } },
        bodyLimit: DEAD_APP_LIMITS.maxZipBytes + 64 * 1024,
      },
      async (req, reply) => {
        if (opts.liveRaises === false)
          return reply.code(503).send({
            error: 'LIVE_PAUSED',
            message: LIVE_PAUSED_MESSAGE,
          } satisfies UploadError);
        if (!store || !pipeline)
          return reply.code(503).send({
            error: 'NO_DATABASE',
            message: 'This API has no database, so it cannot keep an uploaded app',
          } satisfies UploadError);
        if (!req.isMultipart())
          return reply.code(415).send({
            error: 'NOT_MULTIPART',
            message: 'Send the zip as multipart/form-data, in the "zip" field',
          } satisfies UploadError);

        let zip: Uint8Array | undefined;
        let fileName = 'upload.zip';
        let executable: string | undefined;
        let dosTime: string | undefined;
        try {
          for await (const part of req.parts()) {
            if (part.type === 'field') {
              if (part.fieldname === 'dosTime' && typeof part.value === 'string') {
                dosTime = part.value;
                continue;
              }
              if (part.fieldname !== 'executable' || typeof part.value !== 'string')
                return reply.code(400).send({
                  error: 'BAD_FIELD',
                  message: 'Only "zip", "executable" and "dosTime" are taken',
                });
              executable = part.value;
            } else if (part.fieldname === 'zip') {
              zip = new Uint8Array(await part.toBuffer());
              fileName = safeFileName(part.filename);
            } else {
              await part.toBuffer();
            }
          }
        } catch (err) {
          const code = (err as { code?: string }).code;
          if (code === 'FST_REQ_FILE_TOO_LARGE' || code === 'FST_FILES_LIMIT')
            return reply.code(413).send({
              error: 'TOO_BIG',
              message: 'Send one zip of 20 MB at most',
            } satisfies UploadError);
          throw err;
        }
        if (!zip)
          return reply
            .code(400)
            .send({ error: 'NO_ZIP', message: 'Send the zip in the "zip" field' });

        const app_ = unpackDeadApp(zip, { executable });
        if (!app_.ok)
          return reply.code(app_.code === 'TOO_BIG' ? 413 : 400).send({
            error: app_.code,
            message: app_.message,
            ...(app_.programs ? { programs: app_.programs } : {}),
          } satisfies UploadError);

        if (dosTime !== undefined && !isDosTime(dosTime))
          return reply.code(400).send({
            error: 'BAD_DOS_TIME',
            message: 'The DOS clock is a date and time from 1980 to 2099, as YYYY-MM-DD HH:MM:SS',
          } satisfies UploadError);
        const name = `${app_.executable.replace(/\.(EXE|COM)$/, '')} (uploaded)`;
        const project = await store.create({
          fileName,
          zip,
          executable: app_.executable,
          name,
          dosTime: dosTime ?? app_.dosTime,
        });
        await pipeline.start(project.id, 'scan-upload');
        return reply.code(201).send({
          project,
          upload: {
            status: 'scanning',
            executable: app_.executable,
            files: Object.keys(app_.files).sort(),
            dosTime: project.dosTime,
          },
        });
      },
    );
  };
}

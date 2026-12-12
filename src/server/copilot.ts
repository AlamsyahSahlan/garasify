import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { CopilotClient, CopilotClientOptions, CopilotSession, SessionConfig } from "@github/copilot-sdk";
import { z } from "zod";
import { NAMA_APLIKASI } from "@/lib/merek";
import { getDb, getSetting, setSetting } from "@/server/db";

export class CopilotGagal extends Error {
  constructor(public kode: "DIMATIKAN" | "BELUM_LOGIN" | "MODEL" | "WAKTU_HABIS" | "KELUARAN" | "LAINNYA", pesan: string) {
    super(pesan);
  }
}

export function modelCopilot() {
  const model = (process.env.COPILOT_MODEL || "claude-sonnet-5.5").trim();
  return model === "auto" ? "claude-sonnet-5.5" : model;
}

export function copilotDiaktifkan() {
  return (process.env.KEMUDI_COPILOT || "aktif").trim().toLowerCase() !== "mati";
}

function batasWaktu() {
  const n = Number(process.env.COPILOT_TIMEOUT_MS);
  return Number.isFinite(n) && n >= 5000 ? n : 45000;
}

export function copilotClientOptions(directory: string): CopilotClientOptions {
  const allowed = new Set(["PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC", "USERPROFILE", "HOMEDRIVE",
    "HOMEPATH", "APPDATA", "LOCALAPPDATA", "HOME", "TEMP", "TMP", "LANG", "LC_ALL"]);
  return {
    mode: "copilot-cli", workingDirectory: directory, useLoggedInUser: true, logLevel: "none",
    enableRemoteSessions: false,
    env: Object.fromEntries(Object.entries(process.env).filter(([key]) => allowed.has(key.toUpperCase()))),
  };
}

export function copilotSessionConfig(directory: string, instructions: string, model: string): SessionConfig {
  return {
    sessionId: randomUUID(), clientName: "kemudi", model, allowedModels: [model],
    workingDirectory: directory, configDirectory: directory, additionalDirectories: [],
    availableTools: [], excludedTools: ["builtin:*", "mcp:*", "custom:*"], tools: [], mcpServers: {}, customAgents: [],
    includedBuiltinSkills: [], skillDirectories: [], agentDirectories: [], hookDirectories: [], pluginDirectories: [], instructionDirectories: [],
    enableConfigDiscovery: false, skipCustomInstructions: true, enableOnDemandInstructionDiscovery: false,
    enableFileHooks: false, enableHostGitOperations: false, enableSessionStore: false, enableGitHubCacheStore: false,
    enableSkills: false, enableExperimentalMode: false, enableFileChangeTracking: false, enableSessionTelemetry: false,
    requestCanvasRenderer: false, requestExtensions: false, enableMcpApps: false,
    skipEmbeddingRetrieval: true, embeddingCacheStorage: "in-memory", memory: { enabled: false },
    infiniteSessions: { enabled: false }, remoteSession: "off", customAgentsLocalOnly: true, manageScheduleEnabled: false,
    coauthorEnabled: false, mcpOAuthTokenStorage: "in-memory",
    enforceManagedModelDefaults: true,
    systemMessage: { mode: "replace", content: instructions },
    modelCapabilities: { limits: { max_output_tokens: 1200 } },
    onPermissionRequest: () => ({ kind: "reject", feedback: `${NAMA_APLIKASI} tidak mengizinkan alat atau akses host.` }),
    hooks: {
      onPreToolUse: () => ({ permissionDecision: "deny", permissionDecisionReason: `Agen ${NAMA_APLIKASI} tidak memakai alat.` }),
      onErrorOccurred: () => ({ errorHandling: "abort", retryCount: 0 }),
    },
    streaming: true, includeSubAgentStreamingEvents: false,
  };
}

/** Schema transport kecil: semua properti wajib, batas angka/panjang/jumlah dipindah ke deskripsi. */
export function schemaTransport(schema: z.ZodType) {
  return z.toJSONSchema(schema, {
    override: ({ jsonSchema }) => {
      if (jsonSchema.properties) jsonSchema.required = Object.keys(jsonSchema.properties);
      const batas: Record<string, unknown> = {};
      for (const key of ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "maxItems", "minItems"] as const) {
        if (jsonSchema[key] !== undefined) {
          batas[key] = jsonSchema[key];
          delete jsonSchema[key];
        }
      }
      if (Object.keys(batas).length) {
        jsonSchema.description = [jsonSchema.description, `Batas: ${JSON.stringify(batas)}.`].filter(Boolean).join(" ");
      }
    },
  });
}

let antrean: Promise<unknown> = Promise.resolve();

/** Maksimal satu sesi Copilot aktif per proses: panggilan diantre. */
function satuPerSatu<T>(fn: () => Promise<T>): Promise<T> {
  const hasil = antrean.then(fn, fn);
  antrean = hasil.catch(() => undefined);
  return hasil;
}

function catatStatus(ok: boolean, pesan: string) {
  try {
    setSetting("copilot_status", JSON.stringify({ ok, pesan, waktu: new Date().toISOString() }));
  } catch { /* status hanya informasi */ }
}

/** Setelah gagal login/model, Copilot tidak dicoba ulang selama 5 menit agar balasan cadangan tetap cepat. */
function sedangDiistirahatkan(): boolean {
  try {
    const sampai = getSetting("copilot_istirahat_sampai");
    return !!sampai && Date.parse(sampai) > Date.now();
  } catch {
    return false;
  }
}

function istirahatkan(menit: number) {
  try { setSetting("copilot_istirahat_sampai", new Date(Date.now() + menit * 60000).toISOString()); } catch { /* abaikan */ }
}

function hitungPanggilan() {
  try {
    const db = getDb();
    const n = Number(getSetting("copilot_jumlah_panggilan", db) || "0") + 1;
    setSetting("copilot_jumlah_panggilan", String(n), db);
  } catch { /* abaikan */ }
}

type Permintaan = { instruksi: string; input: unknown; responseSchema?: Record<string, unknown> };

async function jalankan({ instruksi, input, responseSchema }: Permintaan): Promise<string> {
  if (!copilotDiaktifkan()) throw new CopilotGagal("DIMATIKAN", "Copilot dimatikan (KEMUDI_COPILOT=mati).");
  if (sedangDiistirahatkan()) throw new CopilotGagal("BELUM_LOGIN", "Copilot sedang tidak tersedia. Mencoba lagi dalam beberapa menit.");
  const modelId = modelCopilot();
  const deadline = batasWaktu();
  let client: CopilotClient | undefined;
  let session: CopilotSession | undefined;
  let directory: string | undefined;
  let detail = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const kerja = (async () => {
    directory = await mkdtemp(join(tmpdir(), "kemudi-copilot-"));
    const sdk = await import("@github/copilot-sdk");
    client = new sdk.CopilotClient(copilotClientOptions(directory));
    await client.start();
    const auth = await client.getAuthStatus();
    if (!auth.isAuthenticated) throw new CopilotGagal("BELUM_LOGIN", "Copilot belum login untuk pengguna Windows ini.");
    const models = await client.listModels();
    const model = models.find((m) => m.id === modelId);
    if (!model || model.policy?.state === "disabled") throw new CopilotGagal("MODEL", `Model ${modelId} tidak tersedia pada akun Copilot.`);
    const config = copilotSessionConfig(directory, instruksi, modelId);
    config.hooks = {
      ...config.hooks,
      onErrorOccurred: (masukan) => {
        detail = String(masukan.error).slice(0, 300);
        return { errorHandling: "abort", retryCount: 0 };
      },
    };
    if (model.supportedReasoningEfforts?.includes("low")) config.reasoningEffort = "low";
    session = await client.createSession(config);
    const tools = await session.rpc.tools.getCurrentMetadata();
    if (tools.tools && tools.tools.length !== 0) throw new CopilotGagal("LAINNYA", "Runtime Copilot tidak memastikan daftar alat kosong.");
    let gangguan = false;
    const lepas = session.on((event) => {
      if (event.type === "tool.execution_start" || event.type === "session.model_change") {
        gangguan = true;
        void session?.abort();
      }
    });
    try {
      hitungPanggilan();
      const prompt = JSON.stringify({ data: input });
      const hasil = await session.sendAndWait(responseSchema ? { prompt, responseSchema } : { prompt }, deadline);
      if (gangguan) throw new CopilotGagal("LAINNYA", "Runtime mencoba memakai alat.");
      const teks = hasil?.data.content?.trim();
      if (!teks) throw new CopilotGagal("KELUARAN", "Copilot tidak memberikan jawaban.");
      return teks.slice(0, 20000);
    } finally {
      lepas();
    }
  })();
  const batas = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new CopilotGagal("WAKTU_HABIS", `Copilot melewati batas waktu ${Math.round(deadline / 1000)} detik.`)), deadline + 5000);
  });
  try {
    const teks = await Promise.race([kerja, batas]);
    catatStatus(true, `Tersambung, model ${modelId}.`);
    return teks;
  } catch (error) {
    kerja.catch(() => undefined);
    if (error instanceof CopilotGagal) {
      if (error.kode === "BELUM_LOGIN" || error.kode === "MODEL") {
        istirahatkan(5);
        catatStatus(false, error.message);
      }
      throw error;
    }
    const pesan = `${error instanceof Error ? error.message : String(error)} ${detail}`.trim();
    if (/timeout|timed out/i.test(pesan)) throw new CopilotGagal("WAKTU_HABIS", "Copilot melewati batas waktu.");
    if (/auth|login|token/i.test(pesan)) {
      istirahatkan(5);
      catatStatus(false, "Copilot belum login.");
      throw new CopilotGagal("BELUM_LOGIN", "Copilot belum login.");
    }
    throw new CopilotGagal("LAINNYA", `Copilot gagal: ${pesan.slice(0, 200)}`);
  } finally {
    clearTimeout(timer);
    try {
      if (session) await Promise.race([session.disconnect(), new Promise((r) => setTimeout(r, 3000))]);
    } catch { /* abaikan */ }
    try {
      if (client) {
        const c = client as CopilotClient;
        await Promise.race([c.stop(), new Promise((r) => setTimeout(r, 5000))]).catch(() => c.forceStop());
      }
    } catch {
      try { await client?.forceStop(); } catch { /* abaikan */ }
    }
    if (directory) await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(() => undefined);
  }
}

/** Jawaban teks biasa (dipakai chat Dimas dan kalimat pembuka). */
export function copilotTeks(instruksi: string, input: unknown): Promise<string> {
  return satuPerSatu(() => jalankan({ instruksi, input }));
}

/** Jawaban JSON kecil yang divalidasi ulang dengan zod. */
export function copilotJson<T>(instruksi: string, input: unknown, schema: z.ZodType<T>): Promise<T> {
  return satuPerSatu(async () => {
    const teks = await jalankan({ instruksi, input, responseSchema: schemaTransport(schema) as Record<string, unknown> });
    let data: unknown;
    try {
      data = JSON.parse(teks.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    } catch {
      throw new CopilotGagal("KELUARAN", "Copilot tidak memberikan JSON yang valid.");
    }
    const hasil = schema.safeParse(data);
    if (!hasil.success) throw new CopilotGagal("KELUARAN", "Keluaran Copilot tidak sesuai format.");
    return hasil.data;
  });
}

/** Pemeriksaan tanpa mengirim prompt: login dan ketersediaan model. */
export async function periksaCopilot(): Promise<{ ok: boolean; pesan: string }> {
  if (!copilotDiaktifkan()) return { ok: false, pesan: "Copilot dimatikan (KEMUDI_COPILOT=mati). Agen memakai mode cadangan." };
  return satuPerSatu(async () => {
    let client: CopilotClient | undefined;
    let directory: string | undefined;
    try {
      directory = await mkdtemp(join(tmpdir(), "kemudi-copilot-cek-"));
      const sdk = await import("@github/copilot-sdk");
      client = new sdk.CopilotClient(copilotClientOptions(directory));
      await Promise.race([client.start(), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 30000))]);
      const auth = await client.getAuthStatus();
      if (!auth.isAuthenticated) {
        return { ok: false, pesan: "Copilot belum login. Jalankan login GitHub Copilot CLI dengan akun Windows yang sama, lalu jalankan ulang npm run demo." };
      }
      const models = await client.listModels();
      const model = models.find((m) => m.id === modelCopilot());
      if (!model) return { ok: false, pesan: `Model ${modelCopilot()} tidak tersedia. Ubah COPILOT_MODEL di .env.local ke model yang tersedia.` };
      if (model.policy?.state === "disabled") return { ok: false, pesan: `Model ${modelCopilot()} dinonaktifkan oleh kebijakan akun.` };
      return { ok: true, pesan: `Tersambung sebagai ${auth.login ?? "pengguna Copilot"}, model ${modelCopilot()}.` };
    } catch (error) {
      return { ok: false, pesan: `Copilot tidak dapat dijalankan (${error instanceof Error ? error.message.slice(0, 120) : "galat"}). Agen memakai mode cadangan.` };
    } finally {
      try { if (client) await Promise.race([client.stop(), new Promise((r) => setTimeout(r, 5000))]); } catch { try { await client?.forceStop(); } catch { /* abaikan */ } }
      if (directory) await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(() => undefined);
    }
  });
}

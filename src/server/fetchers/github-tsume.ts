// Mate problems from a public GitHub repository of tsume KIF files, such as
// https://github.com/Crossing-Void/tsume-shogi: one folder per mate length
// ("3/12.kif" is a 3手詰). Nothing of such a repository ships with the app; the
// user asks for it and it goes into their own database.
import { t } from "../lang.js";
import { EventEmitter } from "node:events";
import { decodeText } from "../../core/encode.js";
import { parseTsume, Tsume } from "../tsume.js";

export type FetchBytes = (url: string, init?: { headers?: { [name: string]: string }; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  arrayBuffer(): Promise<ArrayBuffer>;
}>;
export type GithubTsumeStatus = { running: boolean; repo: string; done: number; total: number; added: number; skipped: number; error: string };

const PARALLEL = 8;
const TIMEOUT_MS = 30_000;
/** Lost files in a row after which the connection counts as down. */
const MAX_FAILURES = 10;

/** "owner/name" from that form or a github.com address; null if it is neither. */
export function parseRepo(s: string): string | null {
  const m = /^(?:https?:\/\/(?:www\.)?github\.com\/)?([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(s.trim());
  return m && !/^\.+$/.test(m[2]) ? `${m[1]}/${m[2]}` : null;
}

/** The mate length a file's folder names ("3", "3手詰"), or 0. */
export function lengthFromPath(path: string): number {
  const n = Number(/(?:^|\/)(\d{1,3})(?:手詰?め?)?\/[^/]+$/.exec(path)?.[1] ?? 0);
  return n % 2 ? n : 0;
}

export class GithubTsume extends EventEmitter {
  private state: GithubTsumeStatus = { running: false, repo: "", done: 0, total: 0, added: 0, skipped: 0, error: "" };
  private stopped = false;

  constructor(
    private readonly tsume: Tsume,
    private readonly fetchImpl: FetchBytes = globalThis.fetch as unknown as FetchBytes,
  ) {
    super();
  }

  status() {
    return this.state;
  }

  /** Starts an import in the background. Files imported before are not fetched again. */
  start(repo: string): GithubTsumeStatus {
    if (this.state.running) return this.state;
    this.state = { running: true, repo, done: 0, total: 0, added: 0, skipped: 0, error: "" };
    void this.run(repo)
      .catch((e) => (this.state.error = e instanceof Error ? e.message : String(e)))
      .finally(() => {
        this.state.running = false;
        this.emit("status");
      });
    return this.state;
  }

  private get(url: string) {
    return this.fetchImpl(url, { headers: { "User-Agent": "kifu-study" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  }

  private async run(repo: string) {
    const res = await this.get(`https://api.github.com/repos/${repo}/git/trees/HEAD?recursive=1`);
    if (res.status === 404) throw new Error(t("server.githubHasNoPublicRepository", { repo }));
    if (res.status === 403 || res.status === 429) throw new Error(t("server.githubIsLimitingRequestsTry"));
    if (!res.ok) throw new Error(t("server.githubReturnedHttp", { status: res.status }));
    const tree = (await res.json()) as { sha: string; tree: { path: string; type: string }[] };
    const have = this.tsume.sources(repo);
    const files = tree.tree
      .filter((f) => f.type === "blob" && /\.(kifu?|ki2|csa|jkf)$/i.test(f.path) && !have.has(f.path))
      .map((f) => f.path)
      .sort((a, b) => lengthFromPath(a) - lengthFromPath(b) || a.localeCompare(b, "en", { numeric: true }));
    if (!files.length && !have.size) throw new Error(t("server.hasNoKifuFiles", { repo }));
    this.state.total = files.length;
    let next = 0;
    let failures = 0;
    const worker = async () => {
      while (next < files.length && !this.stopped && failures < MAX_FAILURES) {
        const path = files[next++];
        try {
          const r = await this.get(`https://raw.githubusercontent.com/${repo}/${tree.sha}/${path.split("/").map(encodeURIComponent).join("/")}`);
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const text = decodeText(new Uint8Array(await r.arrayBuffer()));
          failures = 0;
          if (this.stopped) return;
          const mateLen = lengthFromPath(path);
          const { problems } = parseTsume(text, path.split("/").at(-1), mateLen);
          // A solution that doesn't match its folder is a damaged or unfinished file.
          const good = problems.filter((p) => p.answer.length && (!mateLen || p.answer.length === mateLen));
          if (!good.length) this.state.skipped++;
          const name = `${repo.split("/")[1]} ${mateLen ? `${mateLen}手詰` : ""}`.trim();
          this.state.added += this.tsume.add(name, good.map((p) => ({ ...p, title: path.split("/").at(-1)!.replace(/\.[^.]+$/, "") })), `${repo}:${path}`).added;
        } catch {
          failures++;
          this.state.skipped++;
        }
        this.state.done++;
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    if (failures >= MAX_FAILURES) throw new Error(t("server.theConnectionToGithubWas"));
  }

  stop() {
    this.stopped = true;
  }
}

// The system's file dialog, which the desktop app opens through its server. A page in
// a browser has none: browsers never tell a page the full path of a file.
import { ref } from "vue";
import { api, toast } from "./api";
import type { PickKind } from "../core/pick";

export const canPick = ref(false);
export const askCanPick = async () => {
  canPick.value = (await api.get<{ available: boolean }>("/api/pick").catch(() => null))?.available ?? false;
};
/** The chosen paths, or none if the dialog was closed. */
export async function pick(kind: PickKind, current = ""): Promise<string[]> {
  try {
    return (await api.post<{ paths: string[] }>("/api/pick", { kind, current })).paths;
  } catch (e) {
    toast(String(e));
    return [];
  }
}

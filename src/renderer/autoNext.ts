// Moves on by itself after a right answer, once there was time to read what is said about it.
import { onUnmounted, ref } from "vue";

/** Milliseconds to read a text: Japanese and Chinese take longer per character. */
export function readingTime(text: string): number {
  const wide = text.match(/[\u3040-\u30ff\u3400-\u9fff]/g)?.length ?? 0;
  return Math.min(1100 + wide * 110 + (text.length - wide) * 50, 15_000);
}

export function useAutoNext(next: () => void) {
  /** How long the wait under way is, for the bar that shows it; 0 when there is none. */
  const wait = ref(0);
  let timer = 0;
  const stop = () => {
    clearTimeout(timer);
    wait.value = 0;
  };
  /** Waits that many milliseconds, or as long as it takes to read a text. */
  const start = (time: number | string) => {
    stop();
    wait.value = typeof time === "number" ? time : readingTime(time);
    timer = window.setTimeout(() => {
      wait.value = 0;
      next();
    }, wait.value);
  };
  onUnmounted(stop);
  return { wait, start, stop };
}

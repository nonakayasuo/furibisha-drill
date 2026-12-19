// 間隔反復。SM-2 方式。
// 「うまく思い出せるほど次の復習間隔を広げ、つまずいたら間隔を戻す」。学習の記録はブラウザの localStorage に置く

export type SessionResult = {
  /** 出題した手数 */
  total: number;
  /** 一発で正解した手数 */
  firstTry: number;
  /** ヒントを見た手数 */
  hints: number;
  /** 間違えた手（手数 → 回数） */
  mistakes: Record<number, number>;
};

export type HistoryEntry = {
  date: string;
  total: number;
  firstTry: number;
  hints: number;
  quality: number;
  intervalDays: number;
};

export type CardState = {
  reps: number;
  ease: number;
  intervalDays: number;
  /** 次回の復習日 YYYY-MM-DD */
  due: string;
  lastReviewed: string;
  /** 手数ごとの累計ミス回数（苦手な手の表示用） */
  weakMoves: Record<string, number>;
  history: HistoryEntry[];
};

export type ReviewState = { version: 1; updatedAt: string; cards: Record<string, CardState> };

export const EMPTY_STATE: ReviewState = { version: 1, updatedAt: "", cards: {} };

/** 一発正解率とヒント使用率から 0〜5 の想起品質を出す（SM-2 の q） */
export function quality(r: SessionResult): number {
  if (r.total === 0) return 5;
  const acc = r.firstTry / r.total;
  const hintRate = r.hints / r.total;
  return Math.max(0, Math.min(5, Math.round(5 * acc - 2 * hintRate)));
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

export function localDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function schedule(prev: CardState | undefined, r: SessionResult, today: string): CardState {
  const q = quality(r);
  let reps = prev?.reps ?? 0;
  let ease = prev?.ease ?? 2.5;
  let interval: number;

  if (q < 3) {
    // 思い出せなかった → 連続成功をリセットして翌日にもう一度
    reps = 0;
    interval = 1;
  } else {
    reps += 1;
    interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round((prev?.intervalDays ?? 3) * ease);
  }
  ease = Math.max(1.3, Math.min(2.8, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))));

  const weakMoves = { ...(prev?.weakMoves ?? {}) };
  for (const [n, c] of Object.entries(r.mistakes)) weakMoves[n] = (weakMoves[n] ?? 0) + c;

  return {
    reps,
    ease: Math.round(ease * 100) / 100,
    intervalDays: interval,
    due: addDays(today, interval),
    lastReviewed: new Date().toISOString(),
    weakMoves,
    history: [
      ...(prev?.history ?? []),
      { date: today, total: r.total, firstTry: r.firstTry, hints: r.hints, quality: q, intervalDays: interval },
    ],
  };
}

export type CardStatus = "new" | "due" | "later";

export function status(card: CardState | undefined, today: string): CardStatus {
  if (!card) return "new";
  return card.due <= today ? "due" : "later";
}

// 前の名前（furibisha-drill）で localStorage に置いた記録の引き継ぎ

/** from の記録を to に写す。to に 1 つでも記録があれば何もしない */
export function migrateStorage(from: string, to: string): void {
  try {
    const parts = ["v1", "games:v1", "name", "opp"];
    if (parts.some((k) => localStorage.getItem(`${to}:${k}`) !== null)) return;
    for (const k of parts) {
      const v = localStorage.getItem(`${from}:${k}`);
      if (v !== null) localStorage.setItem(`${to}:${k}`, v);
    }
  } catch { /* 保存を使えない環境では何もしない */ }
}

import { supabase } from "../auth/supabase";
import { getDataScope, getScopeGeneration, sessionInvalid } from "../auth/dataScope";
import { SnapshotConflict, type SnapshotStore } from "./snapshotDatabase";
import { encodeBase64, decodeBase64 } from '../domain/base64';
export function cloudSnapshotStore(scope: string): SnapshotStore {
  let readGeneration = getScopeGeneration();
  async function assertAccount() {
    if (scope !== getDataScope()) throw new Error("Аккаунт изменился. Повторите действие.");
    const { data, error } = await supabase.auth.getSession();
    if (error || data.session?.user.id !== scope) throw new Error("Войдите в свой аккаунт.");
  }
  function checkError(error: { code?: string } | null, status: number) {
    if (!error) return;
    if (status === 401) sessionInvalid();
    if (error.code === "23505") throw new SnapshotConflict();
    throw new Error(status === 0 || status >= 500
      ? "Нет связи с облачным дневником. Проверьте интернет и повторите."
      : "Не удалось сохранить или загрузить дневник. Повторите действие.");
  }
  return {
    async read() {
      const generation = getScopeGeneration();
      await assertAccount();
      if (generation !== getScopeGeneration()) throw new Error("Аккаунт изменился. Повторите действие.");
      const { data, error, status } = await supabase.from("forma_diaries").select("revision,snapshot").eq("user_id", scope).maybeSingle();
      checkError(error, status);
      await assertAccount();
      if (generation !== getScopeGeneration()) throw new Error("Аккаунт изменился. Повторите действие.");
      readGeneration = generation;
      return data ? { revision: Number(data.revision), bytes: decodeBase64(data.snapshot) } : { revision: 0, bytes: null };
    },
    async write(previous, bytes) {
      const generation = readGeneration;
      await assertAccount();
      if (generation !== getScopeGeneration()) throw new Error("Аккаунт изменился. Повторите действие.");
      const snapshot = encodeBase64(bytes);
      if (snapshot.length > 8_388_608) throw new Error("Дневник достиг лимита хранения. Обратитесь в поддержку Forma.");
      const result = previous === 0
        ? await supabase.from("forma_diaries").insert({ user_id: scope, snapshot, revision: 1 }).select("revision").single()
        : await supabase.from("forma_diaries").update({ snapshot, revision: previous + 1, updated_at: new Date().toISOString() }).eq("user_id", scope).eq("revision", previous).select("revision").maybeSingle();
      checkError(result.error, result.status);
      if (!result.data) throw new SnapshotConflict();
      await assertAccount();
      if (generation !== getScopeGeneration()) throw new Error("Аккаунт изменился. Повторите действие.");
    },
  };
}

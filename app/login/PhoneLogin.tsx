"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SESSION_KEY, type Session, useStoredJSON } from "@/lib/storage";

const input = "w-full rounded-md border border-slate-300 px-3 py-2 text-base";

/**
 * 電話番号認証の画面（S2）。SMS は送らず、6桁の数字なら通す。
 * 本番では認証サービスの API に置き換え、利用枚数もサーバー側で数える。
 */
export function PhoneLogin() {
  const router = useRouter();
  const [session, setSession] = useStoredJSON<Session>(SESSION_KEY, null);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [error, setError] = useState("");
  const digits = phone.replace(/[^\d]/g, "");

  if (session) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-bold text-slate-900">ログイン中です</h1>
        <p className="mt-2 text-slate-600">電話番号 {session.phone.replace(/\d(?=\d{4})/g, "•")} でログインしています。</p>
        <button type="button" className="mt-5 rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50" onClick={() => setSession(null)}>
          ログアウトする
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">電話番号でログイン</h1>
      <p className="mt-2 text-sm text-slate-600">電話番号は、本人確認と点検した枚数の管理にだけ使います。名前などは登録しません。</p>
      <p className="mt-2 rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">デモ版のため、SMSは送信されません。次の画面で、任意の6桁の数字を入力して進めます。</p>
      {step === "phone" ? (
        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^0\d{9,10}$/.test(digits)) {
              setError("電話番号は0から始まる10桁か11桁の数字で入力してください。");
              return;
            }
            setError("");
            setStep("code");
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block text-slate-700">電話番号</span>
            <input className={input} inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="例: 09012345678" />
          </label>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <button type="submit" className="w-full rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
            確認コードの入力へ進む
          </button>
        </form>
      ) : (
        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^\d{6}$/.test(code)) {
              setError("確認コードは6桁の数字で入力してください。");
              return;
            }
            setSession({ phone: digits });
            router.push("/");
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block text-slate-700">6桁の確認コード（{digits} 宛て）</span>
            <input className={input} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
          </label>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <button type="submit" className="w-full rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
            ログインする
          </button>
          <button type="button" className="w-full text-sm text-slate-600 hover:text-slate-900" onClick={() => setStep("phone")}>
            電話番号を入力し直す
          </button>
        </form>
      )}
    </div>
  );
}

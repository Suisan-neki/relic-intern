import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SITE_NAME } from "@/lib/site";
import { PhoneLogin } from "./PhoneLogin";

export const metadata: Metadata = { title: `ログイン | ${SITE_NAME}` };

export default function LoginPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <PhoneLogin />
      </main>
    </>
  );
}

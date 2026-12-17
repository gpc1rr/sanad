import type { NextConfig } from "next";

// عنوان Supabase ومفتاحه العام (Publishable) ليسا سرّيين، لذلك وُضعا هنا كقيم افتراضية.
// يمكن تغييرهما من .env.local. أما مفتاح الذكاء الاصطناعي فمكانه .env.local فقط.
const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://cpdxouampgviexntfbxk.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_ZAbD9iOqUO4YDUNK4eFZrQ_E13szhMV",
  },
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
};

export default nextConfig;

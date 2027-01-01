import { cookies } from "next/headers";
import { DashboardWorkspace } from "@/components/DashboardWorkspace";
import { PublicOverview } from "@/components/PublicOverview";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { AUTHOR_NAME, AUTHOR_URL, REPO_URL, SITE_DESCRIPTION, SITE_NAME, SITE_SLUG, getSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const isSignedIn = await verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);

  if (isSignedIn) {
    return <DashboardWorkspace />;
  }

  const siteUrl = getSiteUrl();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    alternateName: SITE_SLUG,
    description: SITE_DESCRIPTION,
    url: siteUrl,
    applicationCategory: "CommunicationApplication",
    operatingSystem: "Windows, macOS, Linux",
    license: "https://opensource.org/licenses/MIT",
    codeRepository: REPO_URL,
    author: {
      "@type": "Person",
      name: AUTHOR_NAME,
      url: AUTHOR_URL,
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <PublicOverview />
    </>
  );
}

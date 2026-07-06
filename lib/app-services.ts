import { CampaignManager } from "@/lib/campaign-manager";
import { dispatchPacer } from "@/lib/pacer-store";
import { WhatsAppSocketEngine } from "@/lib/whatsapp-engine";

const globalServices = globalThis as typeof globalThis & {
  __waEngine?: WhatsAppSocketEngine;
  __campaignManager?: CampaignManager;
};

export const waEngine =
  globalServices.__waEngine ??
  (globalServices.__waEngine = new WhatsAppSocketEngine());

export const campaignManager =
  globalServices.__campaignManager ??
  (globalServices.__campaignManager = new CampaignManager(
    () => waEngine,
    () => dispatchPacer,
  ));

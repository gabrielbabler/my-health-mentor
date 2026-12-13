import "dotenv/config";
import { pgClient } from "./db";
import { runMigrationsAndSeed } from "./db/migrate";
import {
  deleteTelegramWebhook,
  getTelegramUpdates,
  isTelegramConfigured,
  setTelegramWebhook,
} from "./lib/telegram/api";
import { handleTelegramUpdate } from "./lib/telegram/handlers";
import { dispatchDueTelegramJobs } from "./lib/telegram/scheduler-jobs";

const TICK_INTERVAL_MS = 60_000;
let pollingActive = false;

async function configureTelegramTransport() {
  if (!isTelegramConfigured()) {
    console.log(
      "[scheduler] TELEGRAM_BOT_TOKEN not set; Telegram transport disabled."
    );
    return;
  }

  if (process.env.NODE_ENV === "production") {
    const appUrl = process.env.APP_URL?.trim()?.replace(/\/$/, "");
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (appUrl && secret) {
      const webhookUrl = `${appUrl}/api/telegram/webhook`;
      await setTelegramWebhook(webhookUrl, secret);
      console.log(`[scheduler] Registered Telegram webhook: ${webhookUrl}`);
    } else {
      console.warn(
        "[scheduler] APP_URL or TELEGRAM_WEBHOOK_SECRET missing in production; webhook not registered."
      );
    }
    return;
  }

  // Local development: use long-polling so no public tunnel is needed
  await deleteTelegramWebhook().catch(() => null);
  pollingActive = true;
  console.log("[scheduler] Telegram long-polling enabled (development mode).");

  let offset: number | undefined;
  const pollLoop = async () => {
    while (pollingActive) {
      try {
        const updates = await getTelegramUpdates(offset, 25);
        for (const update of updates) {
          offset = update.update_id + 1;
          await handleTelegramUpdate(update).catch((err) => {
            console.error("[telegram/polling] Update error:", err);
          });
        }
      } catch (error) {
        console.error("[telegram/polling] Poll error:", error);
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  };

  pollLoop().catch((err) => {
    console.error("[telegram/polling] Fatal loop error:", err);
  });
}

async function tick() {
  await dispatchDueTelegramJobs(new Date());
}

async function main() {
  console.log("[scheduler] Starting My Healthy Mentor scheduler...");
  await runMigrationsAndSeed();
  await configureTelegramTransport();

  await tick();
  const interval = setInterval(() => {
    tick().catch((err) => {
      console.error("[scheduler] Tick error:", err);
    });
  }, TICK_INTERVAL_MS);

  const shutdown = async () => {
    console.log("[scheduler] Shutting down...");
    pollingActive = false;
    clearInterval(interval);
    await pgClient.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch(async (err) => {
  console.error("[scheduler] Fatal startup error:", err);
  await pgClient.end();
  process.exit(1);
});

import { ChatWorkspace } from "@/components/chat-workspace";
import { getMentorThread } from "@/lib/services/mentor";
import { requireMember } from "@/lib/session";

export default async function ChatPage() {
  const member = await requireMember();
  const messages = await getMentorThread(member.id);

  return (
    <ChatWorkspace
      initialMessages={messages}
      telegramConnected={Boolean(member.telegramChatId)}
    />
  );
}

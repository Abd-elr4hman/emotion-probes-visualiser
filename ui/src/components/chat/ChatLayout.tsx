import { ChatWindow } from "./ChatWindow"
import { ChatInput } from "./ChatInput"

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
}

interface ChatLayoutProps {
  messages: Message[]
  onSend: (message: string) => void
  isLoading?: boolean
}

export function ChatLayout({ messages, onSend, isLoading }: ChatLayoutProps) {
  return (
    <div className="flex flex-col h-full">
      <ChatWindow messages={messages} />
      <ChatInput onSend={onSend} disabled={isLoading} />
    </div>
  )
}

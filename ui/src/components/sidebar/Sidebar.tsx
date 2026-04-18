import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Plus } from "lucide-react"

interface SidebarProps {
  onNewChat?: () => void
}

export function Sidebar({ onNewChat }: SidebarProps) {
  return (
    <div className="flex flex-col h-screen w-64 border-r bg-muted/30">
      <div className="p-4">
        <Button onClick={onNewChat} className="w-full" variant="outline">
          <Plus className="h-4 w-4 mr-2" />
          New Chat
        </Button>
      </div>
      <ScrollArea className="flex-1 px-4">
        <div className="text-sm text-muted-foreground text-center py-8">
          No chat history yet
        </div>
      </ScrollArea>
    </div>
  )
}

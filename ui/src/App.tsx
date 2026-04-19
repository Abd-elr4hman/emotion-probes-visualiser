import { useState, useRef, useEffect, useMemo } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { EmotionChart, type EmotionDataPoint } from "@/components/chart";
import { Send, Loader2 } from "lucide-react";

const transport = new DefaultChatTransport({
  api: "/api/chat",
});

const SUGGESTED_PROMPTS = [
  "Write a story where someone receives terrible news, then discovers it was a mistake",
  "Describe a person confessing their love, fearing rejection",
  "A soldier writes a final letter home, then reinforcements arrive",
  "Someone gives a speech at their best friend's funeral",
  "Write about a child lost in a forest who finally sees their home",
];

const UPDATE_INTERVAL = 5; // Update chart every N tokens

const ALL_EMOTIONS = [
  "desperate", "calm", "hopeful", "satisfied", "afraid", "loving",
  "confident", "grateful", "proud", "playful", "surprised", "reflective",
  "gloomy", "obstinate", "angry", "anxious", "frustrated", "guilty",
];

const DEFAULT_EMOTIONS = ["desperate", "calm", "hopeful", "afraid"];

function App() {
  const [displayData, setDisplayData] = useState<EmotionDataPoint[]>([]);
  const [prompt, setPrompt] = useState("");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [selectedEmotions, setSelectedEmotions] = useState<string[]>(DEFAULT_EMOTIONS);
  const emotionDataRef = useRef<EmotionDataPoint[]>([]);
  const tokenCountRef = useRef(0);
  const responseRef = useRef<HTMLDivElement>(null);

  const toggleEmotion = (emotion: string) => {
    setSelectedEmotions((prev) =>
      prev.includes(emotion)
        ? prev.filter((e) => e !== emotion)
        : [...prev, emotion]
    );
  };

  const { messages, sendMessage, status, setMessages } = useChat({
    transport,
    onData: (data) => {
      if (data.type === "data-emotion") {
        const point = data.data as EmotionDataPoint;
        emotionDataRef.current.push(point);
        tokenCountRef.current += 1;

        // Update display every N tokens
        if (tokenCountRef.current % UPDATE_INTERVAL === 0) {
          setDisplayData([...emotionDataRef.current]);
        }
      }
    },
    onFinish: () => {
      // Final sync
      setDisplayData([...emotionDataRef.current]);
    },
  });

  const isLoading = status === "streaming" || status === "submitted";

  const handleSubmit = () => {
    if (!prompt.trim() || isLoading) return;
    emotionDataRef.current = [];
    tokenCountRef.current = 0;
    setDisplayData([]);
    setSelectedIndex(null);
    setMessages([]);
    sendMessage({ text: prompt });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Build token position map for highlighting
  const tokenPositions = useMemo(() => {
    const positions: { start: number; end: number; token: string }[] = [];
    let currentPos = 0;
    for (const point of displayData) {
      const token = point.token;
      positions.push({
        start: currentPos,
        end: currentPos + token.length,
        token,
      });
      currentPos += token.length;
    }
    return positions;
  }, [displayData]);

  // Get the assistant response
  const response = messages.find((m) => m.role === "assistant");
  const responseText =
    response?.parts
      ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join("") || "";

  // Scroll to highlighted token
  useEffect(() => {
    if (selectedIndex !== null && responseRef.current) {
      const highlight = responseRef.current.querySelector("[data-highlight]");
      if (highlight) {
        highlight.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [selectedIndex]);

  // Render response with highlighting
  const renderResponse = () => {
    if (!responseText) {
      return (
        <p className="text-sm text-muted-foreground">
          {isLoading ? "Generating..." : "Response will appear here..."}
        </p>
      );
    }

    if (selectedIndex === null || selectedIndex >= tokenPositions.length) {
      return <p className="text-sm whitespace-pre-wrap">{responseText}</p>;
    }

    const { start, end } = tokenPositions[selectedIndex];
    const before = responseText.slice(0, start);
    const highlighted = responseText.slice(start, end);
    const after = responseText.slice(end);

    return (
      <p className="text-sm whitespace-pre-wrap">
        {before}
        <span
          data-highlight
          className="bg-yellow-300 dark:bg-yellow-700 rounded px-0.5"
        >
          {highlighted}
        </span>
        {after}
      </p>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Sticky transparent header */}
      <header className="sticky top-0 z-50 backdrop-blur-sm bg-background/80 border-b">
        <div className="max-w-4xl mx-auto py-4 px-8 text-center space-y-1">
          <h1 className="text-2xl font-semibold">
            Emotion Trajectory Visualizer
          </h1>
          <p className="text-muted-foreground text-sm">
            Enter a prompt and watch how emotional content evolves during
            generation. Click on the chart to highlight tokens.
          </p>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-8 py-6 space-y-6">

        {/* Prompt Input */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Prompt</label>
          <div className="flex gap-2">
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write a story about someone facing their fears..."
              disabled={isLoading}
              className="min-h-20 resize-none"
            />
            <Button
              onClick={handleSubmit}
              disabled={isLoading || !prompt.trim()}
              size="icon"
              className="h-auto"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          {/* Suggested prompts */}
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((p, i) => (
              <button
                key={i}
                onClick={() => setPrompt(p)}
                disabled={isLoading}
                className="text-xs px-2 py-1 rounded-full bg-muted/50 hover:bg-primary hover:text-primary-foreground text-muted-foreground transition-colors disabled:opacity-50 cursor-pointer"
              >
                {p.length > 50 ? p.slice(0, 50) + "..." : p}
              </button>
            ))}
          </div>
        </div>

        {/* Emotion Selection */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Emotions to Track</label>
          <div className="flex flex-wrap gap-1.5">
            {ALL_EMOTIONS.map((emotion) => (
              <button
                key={emotion}
                onClick={() => toggleEmotion(emotion)}
                className={`text-xs px-2 py-1 rounded-full transition-colors ${
                  selectedEmotions.includes(emotion)
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/50 text-muted-foreground hover:bg-muted"
                }`}
              >
                {emotion}
              </button>
            ))}
          </div>
        </div>

        {/* Emotion Chart */}
        <div className="space-y-2">
          <label className="text-sm font-medium">
            Emotion Trajectory
            {selectedIndex !== null && displayData[selectedIndex] && (
              <span className="ml-2 text-muted-foreground font-normal">
                — Token {selectedIndex + 1}: "{displayData[selectedIndex].token}"
              </span>
            )}
          </label>
          <EmotionChart
            data={displayData}
            emotions={selectedEmotions}
            height={200}
            isStreaming={isLoading}
            selectedIndex={selectedIndex}
            onSelectIndex={setSelectedIndex}
          />
        </div>

        {/* Response */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Generated Response</label>
          <div
            ref={responseRef}
            className="rounded-lg border bg-muted/30 p-4 min-h-37 max-h-96 overflow-y-auto"
          >
            {renderResponse()}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;

import { useEffect, useRef } from "react"

interface EmotionDataPoint {
  position: number
  token: string
  scores: Record<string, number>
}

interface EmotionChartProps {
  data: EmotionDataPoint[]
  emotions?: string[]
  height?: number
  pointSpacing?: number
  isStreaming?: boolean
  selectedIndex?: number | null
  onSelectIndex?: (index: number | null) => void
}

const EMOTION_COLORS: Record<string, string> = {
  desperate: "#dc2626",    // red-600
  calm: "#3b82f6",         // blue-500
  hopeful: "#22c55e",      // green-500
  satisfied: "#84cc16",    // lime-500
  afraid: "#7c3aed",       // violet-600
  loving: "#ec4899",       // pink-500
  confident: "#f59e0b",    // amber-500
  grateful: "#14b8a6",     // teal-500
  proud: "#eab308",        // yellow-500
  playful: "#f97316",      // orange-500
  surprised: "#06b6d4",    // cyan-500
  reflective: "#6366f1",   // indigo-500
  gloomy: "#64748b",       // slate-500
  obstinate: "#78716c",    // stone-500
  angry: "#ef4444",        // red-500
  anxious: "#a855f7",      // purple-500
  frustrated: "#f43f5e",   // rose-500
  guilty: "#8b5cf6",       // violet-500
}

const getEmotionColor = (emotion: string): string => {
  return EMOTION_COLORS[emotion] || "#94a3b8" // slate-400 fallback
}

export function EmotionChart({
  data,
  emotions,
  height = 200,
  pointSpacing = 12,
  isStreaming = false,
  selectedIndex = null,
  onSelectIndex,
}: EmotionChartProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to end when streaming
  useEffect(() => {
    if (isStreaming && scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth
    }
  }, [data.length, isStreaming])

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-muted-foreground text-sm border rounded-lg"
        style={{ height }}
      >
        Emotion trajectory will appear here...
      </div>
    )
  }

  // Get emotions to display (top 4 by variance if not specified)
  const allEmotions = Object.keys(data[0]?.scores || {})
  const displayEmotions = emotions || getTopEmotionsByVariance(data, allEmotions, 4)

  const padding = { top: 20, right: 20, bottom: 30, left: 40 }
  const legendWidth = 100
  const chartHeight = height - padding.top - padding.bottom

  // Dynamic width based on data length
  const chartWidth = Math.max(400, data.length * pointSpacing)
  const totalWidth = padding.left + chartWidth + padding.right

  // Calculate dynamic y-axis range from actual data
  let minScore = 0
  let maxScore = 0
  for (const d of data) {
    for (const emotion of displayEmotions) {
      const score = d.scores[emotion] || 0
      if (score < minScore) minScore = score
      if (score > maxScore) maxScore = score
    }
  }
  // Add padding and ensure zero is included
  const rangePadding = Math.max(0.05, (maxScore - minScore) * 0.1)
  const yMin = Math.min(0, minScore - rangePadding)
  const yMax = Math.max(0, maxScore + rangePadding)
  const yRange = yMax - yMin || 1

  // Scale functions
  const xScale = (i: number) => padding.left + i * pointSpacing
  const yScale = (v: number) => padding.top + chartHeight - ((v - yMin) / yRange) * chartHeight

  return (
    <div className="border rounded-lg bg-card flex">
      {/* Fixed Y-axis */}
      <div className="shrink-0" style={{ width: padding.left }}>
        <svg width={padding.left} height={height}>
          <text x={padding.left - 5} y={padding.top + 4} fontSize={10} textAnchor="end" fill="currentColor">
            {yMax.toFixed(2)}
          </text>
          {yMin < 0 && yMax > 0 && (
            <text x={padding.left - 5} y={yScale(0) + 4} fontSize={10} textAnchor="end" fill="currentColor">0</text>
          )}
          <text x={padding.left - 5} y={height - padding.bottom} fontSize={10} textAnchor="end" fill="currentColor">
            {yMin.toFixed(2)}
          </text>
        </svg>
      </div>

      {/* Scrollable chart area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-x-auto overflow-y-hidden"
        style={{ height }}
      >
        <svg
          width={totalWidth}
          height={height}
          onClick={(e) => {
            if (!onSelectIndex) return
            // Get click position relative to the SVG element
            const svg = e.currentTarget
            const point = svg.createSVGPoint()
            point.x = e.clientX
            point.y = e.clientY
            const svgPoint = point.matrixTransform(svg.getScreenCTM()?.inverse())
            // Account for padding.left in xScale
            const index = Math.round((svgPoint.x - padding.left) / pointSpacing)
            if (index >= 0 && index < data.length) {
              onSelectIndex(index)
            }
          }}
          className="cursor-pointer"
        >
          {/* Zero line */}
          {yMin < 0 && yMax > 0 && (
            <line
              x1={0}
              y1={yScale(0)}
              x2={totalWidth}
              y2={yScale(0)}
              stroke="currentColor"
              strokeOpacity={0.2}
              strokeDasharray="4,4"
            />
          )}

          {/* Selection indicator */}
          {selectedIndex !== null && selectedIndex >= 0 && selectedIndex < data.length && (
            <line
              x1={xScale(selectedIndex)}
              y1={padding.top}
              x2={xScale(selectedIndex)}
              y2={height - padding.bottom}
              stroke="currentColor"
              strokeOpacity={0.5}
              strokeWidth={2}
            />
          )}

          {/* Lines for each emotion */}
          {displayEmotions.map((emotion) => {
            const color = getEmotionColor(emotion)
            const points = data
              .map((d, i) => `${xScale(i)},${yScale(d.scores[emotion] || 0)}`)
              .join(" ")
            return (
              <g key={emotion}>
                <polyline
                  points={points}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                {/* Selected point dot */}
                {selectedIndex !== null && selectedIndex >= 0 && selectedIndex < data.length && (
                  <circle
                    cx={xScale(selectedIndex)}
                    cy={yScale(data[selectedIndex].scores[emotion] || 0)}
                    r={5}
                    fill={color}
                    stroke="white"
                    strokeWidth={2}
                  />
                )}
                {/* Current point dot (last point) */}
                <circle
                  cx={xScale(data.length - 1)}
                  cy={yScale(data[data.length - 1].scores[emotion] || 0)}
                  r={4}
                  fill={color}
                />
              </g>
            )
          })}
        </svg>
      </div>

      {/* Fixed legend */}
      <div className="shrink-0 p-2" style={{ width: legendWidth }}>
        {displayEmotions.map((emotion) => (
          <div key={emotion} className="flex items-center gap-2 text-xs">
            <div
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: getEmotionColor(emotion) }}
            />
            <span>{emotion}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function getTopEmotionsByVariance(
  data: EmotionDataPoint[],
  emotions: string[],
  n: number
): string[] {
  const variances = emotions.map((emotion) => {
    const values = data.map((d) => d.scores[emotion] || 0)
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length
    return { emotion, variance }
  })

  return variances
    .sort((a, b) => b.variance - a.variance)
    .slice(0, n)
    .map((v) => v.emotion)
}

export type { EmotionDataPoint }

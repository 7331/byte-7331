// The sky of https://7331.org behind every page: a sparse field of ASCII stars that twinkle, `.` that come and go and a
// few bright ones turning between `*` and `+`. The stars and their twinkle are ascii.rest's aurora piece (MIT,
// https://github.com/bas3line/ascii), as 7331.org draws them (https://github.com/7331/7331). One fixed text
// layer under the page, redrawn 20 times a second; still with reduced motion, stopped while the tab is hidden. Code and
// typed text sit on an opaque background, so a star never reads as a dot in a paste.
import { useEffect, useRef } from "react"

const tau = Math.PI * 2
const framesPerSecond = 20
const fontSizePixels = 14
// One star for every this many cells, as on 7331.org.
const cellsPerStar = 22
const brightStarShare = 0.2

interface Star {
  cellIndex: number
  isBright: boolean
  twinklesPerSecond: number
  twinklePhase: number
}

interface StarFieldLayout {
  columnCount: number
  rowCount: number
  stars: Star[]
}

// 7331.org's seeded generator (mulberry32), so the sky looks the same on every load.
function createSeededRandom(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function layOutStarField(cellWidthPixels: number): StarFieldLayout {
  const columnCount = Math.ceil(innerWidth / cellWidthPixels)
  const rowCount = Math.ceil(innerHeight / fontSizePixels)
  const random = createSeededRandom(5)
  const stars: Star[] = []
  for (let starCount = Math.round((columnCount * rowCount) / cellsPerStar); starCount > 0; starCount--)
    stars.push({
      cellIndex: Math.floor(random() * columnCount) + Math.floor(random() * rowCount) * columnCount,
      isBright: random() < brightStarShare,
      twinklesPerSecond: 0.3 + random() * 1.1,
      twinklePhase: random() * tau,
    })
  return { columnCount, rowCount, stars }
}

function drawStarField({ columnCount, rowCount, stars }: StarFieldLayout, { seconds }: { seconds: number }): string {
  const cells = new Array<string>(columnCount * rowCount).fill(" ")
  for (const star of stars) {
    const twinkle = Math.sin(seconds * star.twinklesPerSecond * tau + star.twinklePhase)
    cells[star.cellIndex] = star.isBright ? (twinkle > 0.3 ? "+" : "*") : twinkle > -0.6 ? "." : " "
  }
  const lines: string[] = []
  for (let rowIndex = 0; rowIndex < rowCount; rowIndex++)
    lines.push(cells.slice(rowIndex * columnCount, (rowIndex + 1) * columnCount).join(""))
  return lines.join("\n")
}

export function StarFieldBackground() {
  const starFieldElement = useRef<HTMLPreElement>(null)

  useEffect(() => {
    const element = starFieldElement.current
    if (!element) return
    const reducedMotionQuery = matchMedia("(prefers-reduced-motion: reduce)")
    const startedAt = performance.now()
    let layout: StarFieldLayout | null = null
    let animationTimer: number | undefined

    function render() {
      if (!layout || !element) return
      const seconds = reducedMotionQuery.matches ? 0 : (performance.now() - startedAt) / 1000
      element.textContent = drawStarField(layout, { seconds })
    }
    function rebuildLayout() {
      if (!element) return
      // One monospace cell's width at this font size, measured once per resize.
      element.textContent = "M".repeat(100)
      const cellWidthPixels = element.getBoundingClientRect().width / 100 || fontSizePixels * 0.6
      layout = layOutStarField(cellWidthPixels)
      render()
    }
    function updatePlayback() {
      window.clearInterval(animationTimer)
      animationTimer = undefined
      render()
      if (!document.hidden && !reducedMotionQuery.matches)
        animationTimer = window.setInterval(render, 1000 / framesPerSecond)
    }

    rebuildLayout()
    updatePlayback()
    window.addEventListener("resize", rebuildLayout)
    reducedMotionQuery.addEventListener("change", updatePlayback)
    document.addEventListener("visibilitychange", updatePlayback)
    return () => {
      window.clearInterval(animationTimer)
      window.removeEventListener("resize", rebuildLayout)
      reducedMotionQuery.removeEventListener("change", updatePlayback)
      document.removeEventListener("visibilitychange", updatePlayback)
    }
  }, [])

  return (
    <pre
      ref={starFieldElement}
      id="star_field_background"
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 -z-10 m-0 w-max overflow-hidden font-mono leading-none whitespace-pre text-[#64646d] opacity-60 select-none"
      style={{ fontSize: fontSizePixels }}
    />
  )
}

export class FrameGapDetector {
  private lastFrameIds = new Map<string, number>()
  private gapCount = 0
  private totalFrames = 0
  private lastLogTime = 0

  check(packetType: string, frameId: number): { isDuplicate: boolean; gap: number } {
    const key = `${packetType}`
    const last = this.lastFrameIds.get(key)

    if (last === undefined) {
      this.lastFrameIds.set(key, frameId)
      return { isDuplicate: false, gap: 0 }
    }

    if (frameId === last) {
      return { isDuplicate: true, gap: 0 }
    }

    const gap = frameId - last
    this.lastFrameIds.set(key, frameId)
    this.totalFrames++

    if (gap > 1) {
      this.gapCount++
      if (Date.now() - this.lastLogTime > 5000) {
        console.warn(`[frame-gap] ${packetType}: ${this.gapCount}/${this.totalFrames} frames with gaps (last gap=${gap})`)
        this.lastLogTime = Date.now()
      }
    }

    return { isDuplicate: false, gap }
  }

  reset(): void {
    this.lastFrameIds.clear()
    this.gapCount = 0
    this.totalFrames = 0
    this.lastLogTime = 0
  }

  stats(): { gapCount: number; totalFrames: number; gapRatio: number } {
    return {
      gapCount: this.gapCount,
      totalFrames: this.totalFrames,
      gapRatio: this.totalFrames > 0 ? this.gapCount / this.totalFrames : 0,
    }
  }
}

export const frameGapDetector = new FrameGapDetector()

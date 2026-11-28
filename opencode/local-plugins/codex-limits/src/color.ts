import { RGBA } from "@opentui/core"

export function blend(foreground: RGBA, background: RGBA, ratio: number): RGBA {
  const [fr, fg, fb] = foreground.toInts()
  const [br, bg, bb] = background.toInts()
  const mix = (top: number, bottom: number) => Math.round(top * ratio + bottom * (1 - ratio))
  return RGBA.fromInts(mix(fr, br), mix(fg, bg), mix(fb, bb), 255)
}

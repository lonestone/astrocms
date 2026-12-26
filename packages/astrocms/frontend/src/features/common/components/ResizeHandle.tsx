import React from 'react'

interface Props {
  onPointerDown: (e: React.PointerEvent) => void
}

export function ResizeHandle({ onPointerDown }: Props) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      onPointerDown={onPointerDown}
      className="group relative w-px shrink-0 cursor-col-resize touch-none bg-border max-lg:hidden"
    >
      <div className="absolute inset-y-0 -left-1 w-2.5 pointer-coarse:-left-2.5 pointer-coarse:w-5 transition-colors duration-150 group-hover:bg-accent/30 group-active:bg-accent/40" />
    </div>
  )
}

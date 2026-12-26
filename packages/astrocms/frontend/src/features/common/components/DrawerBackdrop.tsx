import React from 'react'

interface Props {
  onClose: () => void
}

/** Dims the page behind a side panel opened as a drawer. */
export function DrawerBackdrop({ onClose }: Props) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label="Close panel"
      onClick={onClose}
      className="absolute inset-0 z-10 cursor-default bg-overlay animate-fade-in lg:hidden"
    />
  )
}

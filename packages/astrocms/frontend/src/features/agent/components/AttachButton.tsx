import React, { useCallback, useRef, useState } from 'react'
import { useAui } from '@assistant-ui/react'
import { TbPaperclip, TbPhoto, TbUpload } from 'react-icons/tb'
import { imageTypeOf } from '../../../../../shared/attachments.js'
import { IconButton } from '../../common/components/IconButton.js'
import { Menu, MenuItem } from '../../common/components/Menu.js'
import { useCurrentFilePath } from '../../common/hooks/useCurrentFilePath.js'
import { useMediaModal, type MediaFile } from '../../file/components/MediaModal.js'
import { attachmentContent } from '../utils/attachmentAdapter.js'
import { mediaAttachmentUrl } from '../utils/attachmentUrls.js'

const MENU_HEIGHT = 74

/** Composer button that attaches files from the computer or the media library. */
export function AttachButton() {
  const aui = useAui()
  const filePath = useCurrentFilePath()
  const { openMediaModal } = useMediaModal()
  const inputRef = useRef<HTMLInputElement>(null)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    for (const file of Array.from(e.target.files ?? [])) {
      // A failed upload is shown on the attachment itself
      aui.composer().addAttachment(file).catch(() => {})
    }
    e.target.value = ''
  }

  function handleMedia(files: MediaFile[]) {
    for (const { root, path, name } of files) {
      const type = imageTypeOf(name) ?? ''
      void aui.composer().addAttachment({
        type: 'image',
        name,
        contentType: type,
        content: attachmentContent(mediaAttachmentUrl(root, path), name, type),
      })
    }
  }

  return (
    <>
      <IconButton
        label="Attach files"
        aria-haspopup="menu"
        aria-expanded={!!menu}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          setMenu({ x: rect.left, y: rect.top - MENU_HEIGHT - 4 })
        }}
      >
        <TbPaperclip size={16} />
      </IconButton>
      <input
        ref={inputRef}
        type="file"
        multiple
        onChange={handleFiles}
        className="hidden"
        aria-label="Files to attach"
      />
      {menu && (
        <Menu
          x={menu.x}
          y={menu.y}
          width={220}
          estimatedHeight={MENU_HEIGHT}
          onClose={closeMenu}
        >
          <MenuItem
            icon={<TbUpload size={16} />}
            onClick={() => {
              closeMenu()
              inputRef.current?.click()
            }}
          >
            Upload from computer
          </MenuItem>
          <MenuItem
            icon={<TbPhoto size={16} />}
            onClick={() => {
              closeMenu()
              openMediaModal({
                filePath: filePath ?? '',
                onSelectMany: handleMedia,
              })
            }}
          >
            Choose from media
          </MenuItem>
        </Menu>
      )}
    </>
  )
}

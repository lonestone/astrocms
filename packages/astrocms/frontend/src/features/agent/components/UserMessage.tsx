import React from 'react'
import { MessagePrimitive } from '@assistant-ui/react'
import { TextBlock } from './messages/index.js'
import { ThreadAttachment } from './ThreadAttachment.js'

export function UserMessage() {
  return (
    <MessagePrimitive.Root>
      <div className="mb-1.5 ml-8 flex flex-wrap justify-end gap-1.5 empty:hidden">
        <MessagePrimitive.Attachments>
          {({ attachment }) => <ThreadAttachment attachment={attachment} />}
        </MessagePrimitive.Attachments>
      </div>
      <MessagePrimitive.Content
        components={{
          Text: ({ text }) => <TextBlock text={text} variant="user" />,
        }}
      />
    </MessagePrimitive.Root>
  )
}

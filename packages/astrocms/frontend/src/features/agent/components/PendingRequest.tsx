import React from 'react'
import type { PendingPermission } from '../../../api.js'
import { AskUserQuestionRequest } from './AskUserQuestionRequest.js'
import { PermissionRequest } from './PermissionRequest.js'
import { PlanRequest } from './PlanRequest.js'

interface Props {
  permission: PendingPermission
  onResolved: () => void
}

/** Request from the agent that waits for an answer from the user. */
export function PendingRequest(props: Props) {
  switch (props.permission.toolName) {
    case 'AskUserQuestion':
      return <AskUserQuestionRequest {...props} />
    case 'ExitPlanMode':
      return <PlanRequest {...props} />
    default:
      return <PermissionRequest {...props} />
  }
}

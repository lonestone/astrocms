import React, { useState } from 'react'
import { TbListCheck } from 'react-icons/tb'
import { respondToPermission, type PendingPermission } from '../../../api.js'
import Button from '../../common/components/Button.js'
import { useAgentRuntime } from '../contexts/AgentRuntimeContext.js'
import { TextBlock } from './messages/index.js'

interface Props {
  permission: PendingPermission
  onResolved: () => void
}

/** Plan submitted by the agent in plan mode, to approve before it starts. */
export function PlanRequest({ permission, onResolved }: Props) {
  const { setPermissionMode } = useAgentRuntime()
  const [responding, setResponding] = useState(false)
  const { plan } = permission.input

  async function handleApprove() {
    setResponding(true)
    await respondToPermission(permission.id, 'allow')
    // The backend moves the running session to the same mode
    setPermissionMode('acceptEdits')
    onResolved()
  }

  async function handleReject() {
    setResponding(true)
    await respondToPermission(permission.id, 'deny', {
      message:
        'The user wants to keep planning. Stop here and ask what to change in the plan.',
    })
    onResolved()
  }

  return (
    <div className="mb-3 overflow-hidden rounded-panel border border-accent bg-surface-raised animate-pop-in">
      <div className="flex items-center gap-2 bg-accent-soft px-3 py-2 text-ui font-semibold text-accent-text">
        <TbListCheck size={16} className="shrink-0" />
        Review the plan
      </div>
      {typeof plan === 'string' && (
        <div className="max-h-96 overflow-auto border-t border-border px-2 pt-3">
          <TextBlock text={plan} variant="assistant" />
        </div>
      )}
      <div className="flex flex-wrap gap-2 border-t border-border bg-surface px-3 py-2">
        <Button variant="primary" onClick={handleApprove} disabled={responding}>
          Approve and start
        </Button>
        <Button variant="ghost" onClick={handleReject} disabled={responding}>
          Keep planning
        </Button>
      </div>
    </div>
  )
}

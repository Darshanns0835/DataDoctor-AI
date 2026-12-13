import React, { useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'

export function Button({ variant = 'primary', className = '', ...props }) {
  return (
    <button type="button" className={variant + ' ' + className} {...props} />
  )
}
export function DeleteAction({ label, description, match, remove }) {
  const dialog = useRef(null)
  const [value, type] = useState('')
  return (
    <>
      <Button
        variant="quiet destructive"
        aria-label={label}
        onClick={() => {
          type('')
          dialog.current.showModal()
        }}
      >
        <Trash2 />
      </Button>
      <dialog ref={dialog} aria-label={label}>
        <h2>Confirm deletion</h2>
        <p>{description}</p>
        {match && (
          <label>
            Type {match} to confirm
            <input
              autoComplete="off"
              value={value}
              onChange={(e) => type(e.target.value)}
            />
          </label>
        )}
        <footer className="action-footer">
          <Button variant="outline" onClick={() => dialog.current.close()}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={!!match && value !== match}
            onClick={() => {
              dialog.current.close()
              remove()
            }}
          >
            Delete permanently
          </Button>
        </footer>
      </dialog>
    </>
  )
}
export function EmptyState({ children = 'No records yet.' }) {
  return <p className="empty">{children}</p>
}
export function Loading({ label = 'Working' }) {
  return <progress aria-label={label} />
}

/** Shadcn-style wrappers around Radix, dressed for the desk. */
import { AlertDialog as RAlert, Dialog as RDialog, Popover as RPopover, Slider as RSlider, Tooltip as RTooltip } from 'radix-ui';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Button({ variant = 'solid', className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'solid' | 'line' | 'quiet' | 'danger' }) {
  return <button type="button" className={cn('btn', `btn-${variant}`, className)} {...props} />;
}

export function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal><RTooltip.Content className="tip" sideOffset={6}>{label}</RTooltip.Content></RTooltip.Portal>
    </RTooltip.Root>
  );
}
export const TipProvider = RTooltip.Provider;

export function Popover({ trigger, label, children, open, onOpenChange }: { trigger: ReactNode; label: string; children: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  return (
    <RPopover.Root open={open} onOpenChange={onOpenChange}>
      <RPopover.Trigger asChild>{trigger}</RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content className="slip" aria-label={label} sideOffset={8} collisionPadding={12}>{children}</RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  );
}

export function Sheet({ open, onClose, title, description, className, modal = true, children }: { open: boolean; onClose: () => void; title: string; description: string; className?: string; modal?: boolean; children: ReactNode }) {
  return (
    <RDialog.Root open={open} modal={modal} onOpenChange={(o) => { if (!o) onClose(); }}>
      <RDialog.Portal>
        {modal && <RDialog.Overlay className="veil" />}
        <RDialog.Content className={cn('sheet', className)} onInteractOutside={modal ? undefined : (e) => e.preventDefault()}>
          <RDialog.Title className="sheet-title">{title}</RDialog.Title>
          <RDialog.Description className="sr-only">{description}</RDialog.Description>
          <RDialog.Close className="sheet-close">Close</RDialog.Close>
          {children}
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

export function Confirm({ open, title, body, children }: { open: boolean; title: string; body: string; children: ReactNode }) {
  return (
    <RAlert.Root open={open}>
      <RAlert.Portal>
        <RAlert.Overlay className="veil" />
        <RAlert.Content className="card confirm">
          <RAlert.Title className="card-title">{title}</RAlert.Title>
          <RAlert.Description className="card-text">{body}</RAlert.Description>
          <div className="confirm-actions">{children}</div>
        </RAlert.Content>
      </RAlert.Portal>
    </RAlert.Root>
  );
}

export function Slider({ label, value, display, min, max, step, onChange }: { label: string; value: number; display: string; min: number; max: number; step: number; onChange: (value: number) => void }) {
  return (
    <div className="field-row">
      <span className="field-name">{label}</span>
      <RSlider.Root className="slider" value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v!)}>
        <RSlider.Track className="slider-track"><RSlider.Range className="slider-range" /></RSlider.Track>
        <RSlider.Thumb className="slider-thumb" aria-label={label} aria-valuetext={display} />
      </RSlider.Root>
      <output className="field-value">{display}</output>
    </div>
  );
}

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <fieldset className="choice">
      <legend className="field-name">{label}</legend>
      <div className="choice-row">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </fieldset>
  );
}

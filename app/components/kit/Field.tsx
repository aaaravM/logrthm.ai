import { CircleAlert } from "lucide-react";
import { useId, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";

type Common = {
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
};

type InputProps = Common & { as?: "input" } & Omit<ComponentPropsWithoutRef<"input">, "className">;
type TextareaProps = Common & { as: "textarea" } & Omit<ComponentPropsWithoutRef<"textarea">, "className">;
type CustomProps = Common & {
  as: "custom";
  /** Render prop for custom controls (e.g. the budget knob): wire the ids it receives. */
  render: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
};

const control =
  "w-full rounded-md border border-ui-line bg-transparent px-4 py-3 text-base text-paper placeholder:text-dim " +
  "transition-colors dur-2 hover:border-paper focus-visible:border-paper aria-[invalid=true]:border-paper";

/**
 * DESIGN.md §9 Field: label, control, hint, error. Errors are words plus an
 * icon next to the field (no colour coding), linked with aria-describedby.
 */
export function Field(props: InputProps | TextareaProps | CustomProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const { label, hint, error, className } = props;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  const invalid = Boolean(error);

  let field: ReactNode;
  if (props.as === "custom") {
    field = props.render({ id, describedBy, invalid });
  } else if (props.as === "textarea") {
    const { as: _as, label: _l, hint: _h, error: _e, className: _c, ...rest } = props;
    field = (
      <textarea
        id={id}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        className={cn(control, "min-h-32 resize-y")}
        {...rest}
      />
    );
  } else {
    const { as: _as, label: _l, hint: _h, error: _e, className: _c, ...rest } = props;
    field = (
      <input
        id={id}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        className={cn(control, "h-12")}
        {...rest}
      />
    );
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-sm text-dim">
        {label}
      </label>
      {field}
      {hint ? (
        <p id={hintId} className="text-sm text-dim">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="flex items-start gap-2 text-sm text-paper">
          <Icon icon={CircleAlert} size={16} className="icon-cap shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

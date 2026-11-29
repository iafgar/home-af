import { useState, useRef, useCallback, forwardRef } from "react";

function formatDisplay(raw: string): string {
    if (!raw && raw !== "0") return "";

    const [intPart, decPart] = raw.split(".");
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

    if (decPart !== undefined) {
        return `${formattedInt}.${decPart.slice(0, 2)}`;
    }
    return formattedInt;
}

function toRaw(display: string): string {
    // Remove all commas
    return display.replace(/,/g, "");
}

function parseValue(raw: string): number | null {
    if (raw === "" || raw === "-") return null;
    const n = parseFloat(raw);
    return isNaN(n) ? null : n;
}

export interface NumericInputProps
    extends Omit<
        React.InputHTMLAttributes<HTMLInputElement>,
        "onChange" | "value" | "defaultValue" | "type"
    > {
    /** Controlled numeric value. Use `null` for empty. */
    value?: number | null;
    /** Default value for uncontrolled usage. */
    defaultValue?: number | null;
    /** Called with the parsed number (or null when empty). */
    onChange?: (value: number | null) => void;
    /** Allow negative numbers. Defaults to false. */
    allowNegative?: boolean;
    /** Placeholder text. */
    placeholder?: string;
    /** Additional class names for the <input> element. */
    className?: string;
    /** Prefix symbol (e.g. "$"). */
    prefix?: string;
    /** Suffix symbol (e.g. "MXN"). */
    suffix?: string;
    /** Error message shown below the input. */
    error?: string;
    /** Label rendered above the input. */
    label?: string;
}

export const NumericInput = forwardRef<HTMLInputElement, NumericInputProps>(
    (
        {
            value: controlledValue,
            defaultValue,
            onChange,
            allowNegative = false,
            placeholder = "0",
            className = "",
            prefix,
            suffix,
            error,
            label,
            id,
            disabled,
            ...rest
        },
        ref
    ) => {
        const isControlled = controlledValue !== undefined;

        // Internal display state (the formatted string the user sees)
        const [display, setDisplay] = useState<string>(() => {
            const init = isControlled ? controlledValue : defaultValue;
            if (init === 0) return "";
            return init != null ? formatDisplay(String(init)) : "";
        });

        // Keep a ref to the raw (unformatted) string so we can track caret precisely
        const rawRef = useRef<string>(toRaw(display));

        // Sync controlled value → display when it changes externally
        const prevControlled = useRef(controlledValue);
        if (isControlled && controlledValue !== prevControlled.current) {
            prevControlled.current = controlledValue;
            if (controlledValue === 0) {
                rawRef.current = "";
                setDisplay("");
            } else {
                const newRaw = controlledValue != null ? String(controlledValue) : "";
                rawRef.current = newRaw;
                setDisplay(formatDisplay(newRaw));
            }
        }

        /**
         * Given a caret position in the OLD display string and the NEW display
         * string, figures out where the caret should land after formatting.
         *
         * Strategy: count how many *digits/dot/minus* chars are to the left of the
         * old caret, then place the caret right after that many such chars in the
         * new display string.
         */
        function adjustCaret(
            inputEl: HTMLInputElement,
            oldDisplay: string,
            newDisplay: string,
            oldCaret: number
        ) {
            // Count significant chars to the left of old caret (excluding commas)
            let sigCount = 0;
            for (let i = 0; i < oldCaret; i++) {
                if (oldDisplay[i] !== ",") sigCount++;
            }
            // Find corresponding position in new display
            let newCaret = 0;
            let counted = 0;
            while (newCaret < newDisplay.length && counted < sigCount) {
                if (newDisplay[newCaret] !== ",") counted++;
                newCaret++;
            }
            requestAnimationFrame(() => {
                inputEl.setSelectionRange(newCaret, newCaret);
            });
        }

        const handleChange = useCallback(
            (e: React.ChangeEvent<HTMLInputElement>) => {
                const inputEl = e.currentTarget;
                const caretPos = inputEl.selectionStart ?? 0;
                const oldDisplay = display;
                const typedDisplay = inputEl.value;

                // Strip commas → raw string
                let raw = typedDisplay.replace(/,/g, "");

                // Guard: only allow digits, one dot, and optional leading minus
                const validPattern = allowNegative
                    ? /^-?\d*\.?\d{0,2}$/
                    : /^\d*\.?\d{0,2}$/;

                if (raw !== "" && !validPattern.test(raw)) {
                    // Revert to previous display but keep caret in place
                    setDisplay(oldDisplay);
                    requestAnimationFrame(() => {
                        inputEl.setSelectionRange(caretPos - 1, caretPos - 1);
                    });
                    return;
                }

                // Preserve trailing dot so user can type decimals (e.g. "1,234.")
                const trailingDot = raw.endsWith(".");
                rawRef.current = raw;

                const formatted = trailingDot
                    ? formatDisplay(raw.slice(0, -1)) + "."
                    : formatDisplay(raw);

                setDisplay(formatted);
                adjustCaret(inputEl, oldDisplay, formatted, caretPos);

                if (!isControlled) {
                    // uncontrolled: just fire callback
                }
                onChange?.(parseValue(raw));
            },
            [display, allowNegative, isControlled, onChange]
        );

        const handleKeyDown = useCallback(
            (e: React.KeyboardEvent<HTMLInputElement>) => {
                const inputEl = e.currentTarget;

                // When pressing Backspace/Delete over a comma, skip it
                if (e.key === "Backspace") {
                    const caret = inputEl.selectionStart ?? 0;
                    if (
                        inputEl.selectionStart === inputEl.selectionEnd &&
                        caret > 0 &&
                        display[caret - 1] === ","
                    ) {
                        e.preventDefault();
                        inputEl.setSelectionRange(caret - 1, caret - 1);
                    }
                }
                if (e.key === "Delete") {
                    const caret = inputEl.selectionStart ?? 0;
                    if (
                        inputEl.selectionStart === inputEl.selectionEnd &&
                        display[caret] === ","
                    ) {
                        e.preventDefault();
                        inputEl.setSelectionRange(caret + 1, caret + 1);
                    }
                }
            },
            [display]
        );

        const inputId = id ?? (label ? `numeric-input-${label.replace(/\s+/g, "-").toLowerCase()}` : undefined);
        const hasAffix = !!prefix || !!suffix;

        return (
            <div className="flex flex-col gap-1 w-full">
                {label && (
                    <label
                        htmlFor={inputId}
                        className="text-sm font-medium text-gray-700 dark:text-gray-300"
                    >
                        {label}
                    </label>
                )}

                <div
                    className={[
                        "flex items-center rounded-lg border bg-white dark:bg-gray-900 transition-colors",
                        error
                            ? "border-red-400 focus-within:ring-2 focus-within:ring-red-300"
                            : "border-gray-300 dark:border-gray-600 focus-within:ring-2 focus-within:ring-blue-400 focus-within:border-blue-400",
                        disabled ? "opacity-50 cursor-not-allowed bg-gray-50 dark:bg-gray-800" : "",
                    ]
                        .filter(Boolean)
                        .join(" ")}
                >
                    {prefix && (
                        <span className="pl-3 pr-1 text-gray-400 dark:text-gray-500 text-sm select-none shrink-0">
                            {prefix}
                        </span>
                    )}

                    <input
                        {...rest}
                        ref={ref}
                        id={inputId}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        disabled={disabled}
                        value={display}
                        placeholder={placeholder}
                        onChange={handleChange}
                        onKeyDown={handleKeyDown}
                        aria-invalid={!!error}
                        aria-describedby={error ? `${inputId}-error` : undefined}
                        className={[
                            "flex-1 min-w-0 bg-transparent py-2 text-right font-mono text-sm",
                            "text-gray-900 dark:text-gray-100",
                            "placeholder:text-gray-300 dark:placeholder:text-gray-600",
                            "outline-none",
                            !hasAffix ? "px-3" : "",
                            prefix ? "pl-1 pr-0" : "",
                            suffix ? "pl-3 pr-1" : "",
                            prefix && suffix ? "px-1" : "",
                            disabled ? "cursor-not-allowed" : "",
                            className,
                        ]
                            .filter(Boolean)
                            .join(" ")}
                    />

                    {suffix && (
                        <span className="pr-3 pl-1 text-gray-400 dark:text-gray-500 text-sm select-none shrink-0">
                            {suffix}
                        </span>
                    )}
                </div>

                {error && (
                    <p
                        id={`${inputId}-error`}
                        role="alert"
                        className="text-xs text-red-500 mt-0.5"
                    >
                        {error}
                    </p>
                )}
            </div>
        );
    }
);

NumericInput.displayName = "NumericInput";
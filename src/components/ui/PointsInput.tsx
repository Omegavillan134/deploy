"use client";
export default function PointsInput({ defaultValue = 100, className = "" }: { defaultValue?: number; className?: string }) {
  return <input name="points" type="text" inputMode="numeric" pattern="[0-9]+" required maxLength={4} defaultValue={defaultValue} className={`input-field ${className}`}
    onInput={event => {
      const input = event.currentTarget;
      input.value = input.value.replace(/\D/g, "");
      input.setCustomValidity(input.value && Number(input.value) > 1000 ? "Points must be between 0 and 1000." : "");
    }} />;
}

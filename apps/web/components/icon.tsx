import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

export const Icon = ({ of, size = 22 }: { of: IconSvgElement; size?: number }) => <HugeiconsIcon icon={of} size={size} strokeWidth={2} aria-hidden="true" />;

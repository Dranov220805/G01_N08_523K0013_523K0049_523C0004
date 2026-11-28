/** MapIcon — Icon bản đồ gấp, dùng cho tab Hành trình. */
import { ColorKey, COLORS } from "@/src/themes/colors";
import clsx from "clsx";

type Props = React.SVGProps<SVGSVGElement> & {
  variant?: ColorKey;
};

export default function MapIcon({ variant = "secondary", ...props }: Props) {
  return (
    <svg width="24px" height="24px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={clsx(COLORS[variant], props?.className)} {...props}>
      <path d="M9 18L3.5 20.5V6L9 3.5M9 18L15 20.5M9 18V3.5M15 20.5L20.5 18V3.5L15 6M15 20.5V6M15 6L9 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

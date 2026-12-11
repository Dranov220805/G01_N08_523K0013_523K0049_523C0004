/** XmarkCircleIcon — Icon dấu X trong vòng tròn, dùng cho trạng thái rỗng / đóng. */
import { ColorKey, COLORS } from "@/src/themes/colors";
import clsx from "clsx";

type Props = React.SVGProps<SVGSVGElement> & {
  variant?: ColorKey;
};

export default function XmarkCircleIcon({ variant = "secondary", ...props }: Props) {
  return (
    <svg width="24px" height="24px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={clsx(COLORS[variant], props?.className)} {...props}>
      <path d="M9.17 14.83L14.83 9.17M14.83 14.83L9.17 9.17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** PhoneIcon — Icon điện thoại, dùng cho lối tắt tới Thông tin liên lạc. */
import { ColorKey, COLORS } from "@/src/themes/colors";
import clsx from "clsx";

type Props = React.SVGProps<SVGSVGElement> & {
  variant?: ColorKey;
};

export default function PhoneIcon({ variant = "secondary", ...props }: Props) {
  return (
    <svg width="24px" height="24px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={clsx(COLORS[variant], props?.className)} {...props}>
      <path
        d="M6.01 3.61H8.09C8.55 3.61 8.95 3.92 9.06 4.37L9.9 7.74C10 8.14 9.86 8.56 9.55 8.82L7.9 10.19C9.05 12.7 11.09 14.74 13.6 15.89L14.97 14.24C15.23 13.93 15.65 13.79 16.05 13.89L19.42 14.73C19.87 14.84 20.18 15.24 20.18 15.7V17.78C20.18 19.01 19.04 19.9 17.84 19.63C14.62 18.92 11.53 17.32 9 14.79C6.47 12.26 4.87 9.17 4.16 5.95C3.89 4.75 4.78 3.61 6.01 3.61Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

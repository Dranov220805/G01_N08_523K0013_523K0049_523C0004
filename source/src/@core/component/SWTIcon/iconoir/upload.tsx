/** UploadIcon — Icon tải lên (mũi tên lên + đường kẻ ngang). */
export default function UploadIcon({
  width,
  height,
  ...props
}: {
  width?: string;
  height?: string;
  [key: string]: any;
}) {
  return (
    <svg width={width || "24px"} height={height || "24px"} strokeWidth="1.5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" color="#000000" {...props}>
      <path d="M6 20L18 20" stroke="#000000" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 16V4M12 4L15.5 7.5M12 4L8.5 7.5" stroke="#000000" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

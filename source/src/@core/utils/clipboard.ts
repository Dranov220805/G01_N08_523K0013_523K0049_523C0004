import { showMessageError, showMessageSuccess } from "./message";

/**
 * Sao chép một chuỗi vào clipboard.
 * Có nhánh dự phòng cho trình duyệt không hỗ trợ navigator.clipboard
 * (thường gặp khi mở qua HTTP trên điện thoại).
 */
export const copyToClipboard = async (
  value: string,
  successMessage: string = "Đã sao chép.",
): Promise<void> => {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    showMessageSuccess(successMessage);
  } catch {
    showMessageError("Không sao chép được, vui lòng thử lại.");
  }
};

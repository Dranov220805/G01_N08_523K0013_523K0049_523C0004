/** useSWTModal — Wraps antd modal methods with rounded container styling applied by default. */
import { App } from "antd";
import type { ModalFuncProps } from "antd";
/** Merges caller-supplied styles with BASE container style (rounded corners, hidden overflow). */
const merge = (options: ModalFuncProps): ModalFuncProps => ({
  ...options,
  styles: {
    ...options.styles,
    container: {
      borderRadius: 10,
      overflow: "hidden",
      ...(options.styles as any)?.container,
    },
  } as ModalFuncProps["styles"],
});

/** Hook trả về các phương thức mở modal (confirm, error, warning, info, success)
 *  với style container mặc định đã được áp dụng. */
const useSWTModal = () => {
  const { modal } = App.useApp();

  return {
    confirm: (options: ModalFuncProps) => modal.confirm(merge(options)),
    error:   (options: ModalFuncProps) => modal.error(merge(options)),
    warning: (options: ModalFuncProps) => modal.warning(merge(options)),
    info:    (options: ModalFuncProps) => modal.info(merge(options)),
    success: (options: ModalFuncProps) => modal.success(merge(options)),
  };
};

export default useSWTModal;

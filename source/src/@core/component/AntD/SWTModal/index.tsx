/**
 * SWTModal — Wrapper Ant Design Modal với thiết kế tùy chỉnh.
 */
import { Modal, ModalProps } from "antd";
import SWTSpin from "../SWTSpin";

type SWTModalProps = ModalProps & {
  loading?: boolean;
  /**
   * Ẩn hoàn toàn phần header. Dùng cho các modal của customer domain —
   * thiết kế ở đó là thẻ trắng bo góc với tiêu đề nằm trong nội dung,
   * không có thanh tiêu đề riêng.
   */
  hideHeader?: boolean;
};

const SWTModal = ({ children, loading = false, hideHeader = false, ...props }: SWTModalProps) => {
  const maskProp = props?.mask ?? { closable: false };

  const callerStyles = typeof props?.styles === "object" ? (props.styles as Record<string, React.CSSProperties>) : undefined;

  return (
    <SWTSpin spinning={loading}>
      <Modal
        {...props}
        title={hideHeader ? null : <span className="text-xl">{props?.title || "Xác nhận thao tác"}</span>}
        closable={props?.closable ?? false}
        mask={maskProp}
        open={props?.open}
        onOk={props?.onOk}
        onCancel={props?.onCancel}
        styles={{
          ...callerStyles,
          header: hideHeader
            ? { display: "none" }
            : {
                marginBottom: 20,
                borderBottom: "none",
                fontSize: 22,
                fontWeight: "bold",
                ...callerStyles?.header,
              },
          container: {
            borderRadius: 10,
            ...callerStyles?.container,
          },
        }}
        className={`${props?.className ?? ""} rounded-3xl`}
      >
        {children}
      </Modal>
    </SWTSpin>
  );
};

export default SWTModal;

/**
 * SWTSpin — Wrapper của Ant Design Spin.
 * Dùng làm loading overlay cho các component khác (SWTForm, SWTSelect...).
 */
import { Spin, type SpinProps } from "antd";

const SWTSpin = ({ children, ...props }: SpinProps) => {
  return <Spin {...props}>{children}</Spin>;
};

export default SWTSpin;

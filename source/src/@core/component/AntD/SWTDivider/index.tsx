/**
 * SWTDivider — Wrapper của Ant Design Divider.
 */

import { Divider, DividerProps } from "antd";

type SWTDividerProps = DividerProps;
const SWTDivider = (props: SWTDividerProps) => {
    return <Divider {...props} />;
};
export default SWTDivider;
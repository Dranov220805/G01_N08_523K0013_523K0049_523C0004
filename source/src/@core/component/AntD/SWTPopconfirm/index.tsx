/**
 * SWTPopconfirm — Wrapper Ant Design Popconfirm với cấu hình mặc định.
 */
import { Popconfirm, PopconfirmProps } from "antd";

const SWTPopconfirm = (props: PopconfirmProps) => {
    return <Popconfirm {...props} />;
};

export default SWTPopconfirm;
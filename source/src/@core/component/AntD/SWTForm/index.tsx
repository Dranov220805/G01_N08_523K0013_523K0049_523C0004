/**
 * SWTForm — Wrapper Ant Design Form với Spin loading overlay.
 */
import { Form, FormProps } from "antd";
import SWTSpin from "../SWTSpin";

export type SWTFormProps = FormProps & {
  children: React.ReactNode;
  loading?: boolean;
};

const SWTForm = ({ children, loading = false, ...props }: SWTFormProps) => {
  return (
    <SWTSpin spinning={loading}>
      <Form {...props} layout={props?.layout ?? "vertical"}>
        {children}
      </Form>
    </SWTSpin>
  );
};

SWTForm.Item = Form.Item;
SWTForm.useForm = Form.useForm;
SWTForm.useWatch = Form.useWatch;
SWTForm.List = Form.List;
SWTForm.Provider = Form.Provider;

export default SWTForm;

import { Rule } from "antd/es/form";

const required: Rule = { required: true, message: "Thông tin không được để trống" };
const emailNormalFormat: Rule = { type: "email", message: "Email không hợp lệ" };

export const rules: Record<string, Rule> = { required, emailNormalFormat };

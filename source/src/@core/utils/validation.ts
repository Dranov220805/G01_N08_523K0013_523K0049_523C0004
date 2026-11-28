/**
 * Tiện ích kiểm tra kiểu dữ liệu.
 * isObject: kiểm tra một giá trị có phải là plain object không (không phải array, null).
 */
const isObject = (obj: any): boolean =>
  typeof obj === "object" && obj !== null && !Array.isArray(obj);

export const validation = {
  isObject,
};

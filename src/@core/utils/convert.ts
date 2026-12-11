/**
 * Tiện ích chuyển đổi dữ liệu.
 *
 * trimStringsInObject: đệ quy trim tất cả string trong object, chuyển Dayjs sang ISO string.
 * formatValue: format giá trị để hiển thị (ngày tháng → DD/MM/YYYY, null → rỗng).
 */
import dayjs, { Dayjs } from "dayjs";
import { validation } from "./validation";

const formatValue = (value: any) => {
  if (value === null || value === undefined) return "";

  if (typeof value === "string" || typeof value === "number") {
    if (typeof value === "string") {
      if (value.includes("-") || value.includes("T")) {
        const d = dayjs(value);
        if (d.isValid()) {
          return d.format("DD/MM/YYYY");
        }
      }
    }
  }

  // React element — trả về nguyên bản để render
  if (typeof value === "object" && value?.$$typeof) {
    return value;
  }

  return value;
};

type ObjectWithStrings = {
  [key: string]: string | ObjectWithStrings | any[];
};

/**
 * Đệ quy trim tất cả string values trong object.
 * Dayjs instances được chuyển sang ISO string.
 * Array items được xử lý từng phần tử.
 */
function trimStringsInObject<T extends ObjectWithStrings>(obj: T): T {
  const trimmed = { ...obj };

  for (const key in trimmed) {
    const value = trimmed[key];

    if (dayjs.isDayjs(value)) {
      trimmed[key] = value.toISOString() as T[Extract<keyof T, string>];
    } else if (typeof value === "string") {
      trimmed[key] = value.trim() as T[Extract<keyof T, string>];
    } else if (Array.isArray(value)) {
      trimmed[key] = value.map((item) => {
        if (dayjs.isDayjs(item)) return item.toISOString();
        if (typeof item === "string") return item.trim();
        if (validation.isObject(item)) return trimStringsInObject(item);
        return item;
      }) as T[Extract<keyof T, string>];
    } else if (validation.isObject(value)) {
      trimmed[key] = trimStringsInObject(value) as T[Extract<keyof T, string>];
    }
  }

  return trimmed;
}

export const convert = {
  trimStringsInObject,
  formatValue,
};

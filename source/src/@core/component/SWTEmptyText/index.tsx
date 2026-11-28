/**
 * SWTEmptyText — Hiển thị placeholder khi giá trị là null/undefined/rỗng.
 * Hiển thị "-- N/A --" thay vì ô trống trong bảng hoặc form read-only.
 */
const SWTEmptyText: React.FC<{ text?: React.ReactNode }> = ({ text }) => {
  if (text === null || text === undefined || text === "") {
    return (
      <span style={{ fontStyle: "italic", color: "#999", fontSize: "0.95rem" }}>
        -- N/A --
      </span>
    );
  }

  return <>{text}</>;
};

export default SWTEmptyText;

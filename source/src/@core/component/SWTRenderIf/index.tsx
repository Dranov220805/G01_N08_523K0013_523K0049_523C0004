/**
 * SWTRenderIf — Component render có điều kiện.
 *
 * Thay thế cho toán tử && để tránh render số 0 không mong muốn trong React.
 * condition=true → render children, condition=false → render null.
 *
 * @example
 * <SWTRenderIf condition={items.length > 0}>
 *   <SWTTable ... />
 * </SWTRenderIf>
 */
const SWTRenderIf = ({
  condition,
  children,
}: {
  condition: boolean;
  children: React.ReactNode;
}) => {
  return <>{condition ? children : null}</>;
};

export default SWTRenderIf;

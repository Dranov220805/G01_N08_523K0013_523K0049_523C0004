/**
 * SWTHeroCard — thẻ trắng nổi trên dải cam ở đầu mỗi trang.
 *
 * Đây là mô-típ lặp lại trong toàn bộ bộ thiết kế customer domain:
 * tiêu đề cam in hoa canh giữa, nội dung tóm tắt, nút hành động canh phải.
 */
type SWTHeroCardProps = {
  title: string;
  children?: React.ReactNode;
  /** Vùng hành động ở đáy thẻ, canh phải theo thiết kế. */
  action?: React.ReactNode;
  className?: string;
};

const SWTHeroCard = ({ title, children, action, className = "" }: SWTHeroCardProps) => {
  return (
    <section className={`app-card px-5 py-4 ${className}`}>
      <h1 className="app-title">{title}</h1>
      {children ? <div className="mt-3">{children}</div> : null}
      {action ? <div className="mt-3 flex justify-end">{action}</div> : null}
    </section>
  );
};

export default SWTHeroCard;

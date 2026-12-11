import SWTGlassLoading from "@/src/@core/component/SWTGlassLoading";

const SWTAppLoader = () => (
  <div className="fixed inset-0 z-[9999] flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950 bg-gradient-to-br from-blue-50/80 via-indigo-50/40 to-purple-50/80 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 transition-colors duration-300">
    <SWTGlassLoading tip="Đang tải dữ liệu..." subTip="Vui lòng chờ trong giây lát" />
  </div>
);

export default SWTAppLoader;

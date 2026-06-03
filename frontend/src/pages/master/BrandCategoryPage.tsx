import { Navigate } from "react-router-dom";

/** 品牌分类已合并至商品分类页左侧下方 */
export default function BrandCategoryPage() {
  return <Navigate to="/master/config/categories" replace />;
}

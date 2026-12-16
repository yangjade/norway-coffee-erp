/** 靜態 Pages 友善路徑：新單號不必預先 generateStaticParams */

export function orderHref(orderId: string): string {
  const id = orderId.trim();
  if (!id) return "/orders/";
  return `/orders/view/?id=${encodeURIComponent(id)}`;
}

export function productHref(productId: string): string {
  const id = productId.trim();
  if (!id) return "/products/";
  return `/products/${encodeURIComponent(id)}/`;
}

export function customerHref(customerId: string): string {
  const id = customerId.trim();
  if (!id) return "/customers/";
  return `/customers/${encodeURIComponent(id)}/`;
}

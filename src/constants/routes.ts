export const PRODUCT_MATRIX_ROUTE = '/product-matrix/product-list'
export const PRODUCT_SOLUTIONS_ROUTE = '/product-matrix/solutions'
export const MARKETING_PUBLIC_LEADS_ROUTE = '/marketing/lead-management/public-leads'
export const MARKETING_MY_LEADS_ROUTE = '/marketing/lead-management/my-leads'
export const MARKETING_LEAD_APPLICATIONS_ROUTE = '/marketing/lead-management/applications'
export const MARKETING_CUSTOMER_LIST_ROUTE = '/marketing/customer-management/customer-list'
export const MARKETING_MY_CUSTOMERS_ROUTE = '/marketing/customer-management/my-customers'
export const MARKETING_CUSTOMER_APPLICATIONS_ROUTE = '/marketing/customer-management/applications'
export const OPPORTUNITY_CONVERSION_ROUTE = '/opportunity-conversion'
export const OPPORTUNITY_PUBLIC_ROUTE = '/opportunity-management/public-opportunities'
export const OPPORTUNITY_LIST_ROUTE = '/opportunity-management/opportunity-list'
export const OPPORTUNITY_MY_ROUTE = '/opportunity-management/my-opportunities'
export const OPPORTUNITY_APPLICATIONS_ROUTE = '/opportunity-management/applications'
export const PROJECT_LIST_ROUTE = '/project-management/project-list'
export const ORDER_INVENTORY_MANAGEMENT_ROUTE = '/order-inventory-management'
export const ORDER_INVENTORY_FCST_ROUTE = '/order-inventory-management/fcst-management'
export const ORDER_INVENTORY_FCST_FORECAST_ROUTE = '/order-inventory-management/fcst-management/forecast'
export const ORDER_INVENTORY_INVENTORY_ROUTE = '/order-inventory-management/inventory-query'

export function getProductDetailRoute(productId: string) {
  return `${PRODUCT_MATRIX_ROUTE}/detail/${productId}`
}

export function getSolutionDetailRoute(solutionId: string) {
  return `${PRODUCT_SOLUTIONS_ROUTE}/detail/${solutionId}`
}

export function getMarketingLeadDetailRoute(leadId: string | number) {
  return `/marketing/lead-management/detail/${leadId}`
}

export function getMarketingCustomerDetailRoute(customerId: string | number) {
  return `/marketing/customer-management/detail/${customerId}`
}

export function getOpportunityDetailRoute(leadId: string | number) {
  return `${OPPORTUNITY_MY_ROUTE}/detail/${leadId}`
}

export function getProjectDetailRoute(projectId: string | number) {
  return `${PROJECT_LIST_ROUTE}/detail/${projectId}`
}

export function getFcstDetailRoute(planId: string | number) {
  return `${ORDER_INVENTORY_FCST_ROUTE}/detail/${planId}`
}

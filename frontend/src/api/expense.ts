import axios from '@/utils/axios'

export type AssistantSession = { sessionToken: string, signal: AbortSignal }

export interface ExpenseData {
  id: string
  date: string
  category: string
  amount: number
  description: string
  createdAt: string
  tags: string[]
  isExtra: boolean
}

export interface ExpenseQuery {
  keyword?: string
  search?: string
  startDate?: string
  endDate?: string
  category?: string
  categories?: string[]
  excludeCategories?: string[]
  excludeTags?: string[]
  tagMatch?: 'all' | 'any'
  excludeKeywords?: string[]
  entryIds?: string[]
  ranges?: string[]
  tags?: string[]
  isExtra?: boolean
  minAmount?: number
  maxAmount?: number
  amountOperator?: 'gt' | 'lt' | 'eq' | 'gte' | 'lte'
  amountValue?: number
  description?: string
  page?: number
  pageSize?: number
}

export interface ExpenseListPagination {
  page: number
  pageSize: number
  total: number
  hasMore: boolean
}

export interface ExpenseListSummary {
  count: number
  totalAmount: number
}

export interface ExpensePaginatedResponse {
  list: ExpenseData[]
  pagination: ExpenseListPagination
  summary: ExpenseListSummary
}

export type ExpenseListResponse = ExpenseData[] | ExpensePaginatedResponse

export type ExpenseCategoryStatRow = {
  _id: string
  total: number
}

export type ExpenseDateStatRow = {
  _id: string
  total: number
}

export type ExpenseStatsResponse = {
  categoryStats: ExpenseCategoryStatRow[]
  dateStats: ExpenseDateStatRow[]
}

export const isExpensePaginatedResponse = (
  data: ExpenseListResponse
): data is ExpensePaginatedResponse => {
  return !Array.isArray(data) && Array.isArray(data.list)
}

class ExpenseApi {
  private baseUrl = '/expenses'

  async getList(query?: ExpenseQuery, session?: AssistantSession): Promise<ExpenseListResponse> {
    const response = await axios.get(this.baseUrl, { params: query, ...session })
    return response.data
  }

  async create(expense: Omit<ExpenseData, 'id' | 'createdAt'> & { clientRequestId?: string }, session?: AssistantSession) {
    const response = await axios.post(this.baseUrl, expense, session)
    return response.data
  }

  async update(id: string, expense: Omit<ExpenseData, 'id' | 'createdAt'>, session?: AssistantSession) {
    const response = await axios.put(`${this.baseUrl}/${id}`, expense, session)
    return response.data
  }

  async getStats(query?: ExpenseQuery) {
    const response = await axios.get(`${this.baseUrl}/stats`, { params: query })
    return response.data as ExpenseStatsResponse
  }

  async delete(id: string, session?: AssistantSession): Promise<void> {
    await axios.delete(`${this.baseUrl}/${id}`, session)
  }
}

export const expenseApi = new ExpenseApi()

export type FinanceType = 'income' | 'expense';

export interface FinanceCategory {
  id: string;
  user_id: string | null;
  name: string;
  type: FinanceType;
  icon: string;
  color: string;
  is_default: boolean;
  created_at: string;
}

export interface FinanceCategoryInput {
  name: string;
  type: FinanceType;
  icon?: string;
  color?: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  category_id: string | null;
  type: FinanceType;
  amount: number;
  transaction_date: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionWithCategory extends Transaction {
  category: FinanceCategory | null;
}

export interface TransactionInput {
  category_id: string | null;
  type: FinanceType;
  amount: number;
  transaction_date: string;
  note?: string | null;
}

export interface TransactionGroup {
  date: string;
  items: TransactionWithCategory[];
  dailyNet: number;
}

export interface MonthlySummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
}

export type BudgetStatus = 'aman' | 'mendekati' | 'melebihi';

export interface BudgetUsage {
  spent: number;
  remaining: number;
  percentage: number;
  status: BudgetStatus;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string | null;
  period_month: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetWithUsage extends Budget {
  category: FinanceCategory | null;
  usage: BudgetUsage;
}

export type SavingsGoalStatus = 'active' | 'completed' | 'archived';

export interface SavingsGoal {
  id: string;
  user_id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  status: SavingsGoalStatus;
  completed_at: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface SavingsGoalWithProgress extends SavingsGoal {
  percentage: number;
  remaining: number;
}

export interface SavingsGoalInput {
  title: string;
  target_amount: number;
  current_amount?: number;
  target_date?: string | null;
  note?: string | null;
}

export interface SavingsGoalTransitionResult {
  goal: SavingsGoal;
  justCompleted: boolean;
}

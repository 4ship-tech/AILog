export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      customers: {
        Row: {
          id: string
          customer_code: string
          name: string
          email: string | null
          phone: string | null
          address: string | null
          created_at: string
        }
        Insert: {
          id?: string
          customer_code: string
          name: string
          email?: string | null
          phone?: string | null
          address?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          customer_code?: string
          name?: string
          email?: string | null
          phone?: string | null
          address?: string | null
          created_at?: string
        }
      }
      shipments: {
        Row: {
          id: string
          shipment_number: string
          customer_id: string | null
          status: string
          created_at: string
          notes: string | null
        }
        Insert: {
          id?: string
          shipment_number: string
          customer_id?: string | null
          status?: string
          created_at?: string
          notes?: string | null
        }
        Update: {
          id?: string
          shipment_number?: string
          customer_id?: string | null
          status?: string
          created_at?: string
          notes?: string | null
        }
      }
      work_orders: {
        Row: {
          id: string
          shipment_id: string | null
          order_number: string
          name: string
          description: string | null
          created_at: string
        }
        Insert: {
          id?: string
          shipment_id?: string | null
          order_number: string
          name: string
          description?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          shipment_id?: string | null
          order_number?: string
          name?: string
          description?: string | null
          created_at?: string
        }
      }
      expense_types: {
        Row: {
          id: string
          name: string
          type: 'expense' | 'revenue'
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          type: 'expense' | 'revenue'
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          type?: 'expense' | 'revenue'
          created_at?: string
        }
      }
      items: {
        Row: {
          id: string
          work_order_id: string | null
          description: string
          quantity: number
          unit: string
          type: 'expense' | 'revenue'
          amount: number
          has_invoice: boolean
          status: string
          created_at: string
          created_by: string | null
          debt_status: string
          debt_paid_amount: number
          entrusted_payment: number
          debt_updated_at: string | null
          debt_notes: string | null
          partner_id: string | null
          payment_proof_url: string | null
        }
        Insert: {
          id?: string
          work_order_id?: string | null
          description: string
          quantity?: number
          unit?: string
          type?: 'expense' | 'revenue'
          amount?: number
          has_invoice?: boolean
          status?: string
          created_at?: string
          created_by?: string | null
          debt_status?: string
          debt_paid_amount?: number
          entrusted_payment?: number
          debt_updated_at?: string | null
          debt_notes?: string | null
          partner_id?: string | null
          payment_proof_url?: string | null
        }
        Update: {
          id?: string
          work_order_id?: string | null
          description?: string
          quantity?: number
          unit?: string
          type?: 'expense' | 'revenue'
          amount?: number
          has_invoice?: boolean
          status?: string
          created_at?: string
          created_by?: string | null
          debt_status?: string
          debt_paid_amount?: number
          entrusted_payment?: number
          debt_updated_at?: string | null
          debt_notes?: string | null
          partner_id?: string | null
          payment_proof_url?: string | null
        }
      }
      partners: {
        Row: {
          id: string
          name: string
          partner_code: string
          email: string | null
          phone: string | null
          address: string | null
          tax_id: string | null
          bank_account: string | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          partner_code: string
          email?: string | null
          phone?: string | null
          address?: string | null
          tax_id?: string | null
          bank_account?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          partner_code?: string
          email?: string | null
          phone?: string | null
          address?: string | null
          tax_id?: string | null
          bank_account?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      invoices: {
        Row: {
          id: string
          item_id: string | null
          file_path: string
          file_name: string
          invoice_type: 'input' | 'output' | null
          uploaded_at: string
        }
        Insert: {
          id?: string
          item_id?: string | null
          file_path: string
          file_name: string
          invoice_type?: 'input' | 'output' | null
          uploaded_at?: string
        }
        Update: {
          id?: string
          item_id?: string | null
          file_path?: string
          file_name?: string
          invoice_type?: 'input' | 'output' | null
          uploaded_at?: string
        }
      }
      item_lines: {
        Row: {
          id: string
          item_id: string
          description: string
          quantity: number
          unit_price: number
          type: 'expense' | 'revenue'
          vat_included: boolean
          vat_percentage: number
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          item_id: string
          description: string
          quantity?: number
          unit_price?: number
          type: 'expense' | 'revenue'
          vat_included?: boolean
          vat_percentage?: number
          created_at?: string
          created_by?: string | null
        }
        Update: {
          id?: string
          item_id?: string
          description?: string
          quantity?: number
          unit_price?: number
          type?: 'expense' | 'revenue'
          vat_included?: boolean
          vat_percentage?: number
          created_at?: string
          created_by?: string | null
        }
      }
    }
  }
}

export type Customer = Database['public']['Tables']['customers']['Row'];
export type Shipment = Database['public']['Tables']['shipments']['Row'];
export type WorkOrder = Database['public']['Tables']['work_orders']['Row'];
export type ExpenseType = Database['public']['Tables']['expense_types']['Row'];
export type Item = Database['public']['Tables']['items']['Row'];
export type Invoice = Database['public']['Tables']['invoices']['Row'];
export type ItemLine = Database['public']['Tables']['item_lines']['Row'];
export type Partner = Database['public']['Tables']['partners']['Row'];

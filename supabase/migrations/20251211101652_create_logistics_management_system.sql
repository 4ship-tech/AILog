/*
  # Hệ thống quản lý doanh thu và chi phí công ty Logistics

  ## Tổng quan
  Hệ thống quản lý lô hàng, work orders, items với chi phí và doanh thu

  ## Bảng mới
  
  ### 1. customers - Khách hàng
    - `id` (uuid, primary key)
    - `name` (text) - Tên khách hàng
    - `email` (text) - Email
    - `phone` (text) - Số điện thoại
    - `address` (text) - Địa chỉ
    - `created_at` (timestamptz) - Ngày tạo
    
  ### 2. shipments - Lô hàng
    - `id` (uuid, primary key)
    - `shipment_number` (text, unique) - Mã lô hàng
    - `customer_id` (uuid, foreign key) - Khách hàng
    - `status` (text) - Trạng thái (pending, in_progress, completed, cancelled)
    - `created_at` (timestamptz) - Thời gian tạo lô hàng
    - `notes` (text) - Ghi chú
    
  ### 3. work_orders - Work Orders trong lô hàng
    - `id` (uuid, primary key)
    - `shipment_id` (uuid, foreign key) - Lô hàng
    - `order_number` (text) - Mã work order
    - `description` (text) - Mô tả
    - `created_at` (timestamptz) - Ngày tạo
    
  ### 4. expense_types - Loại chi phí/doanh thu
    - `id` (uuid, primary key)
    - `name` (text) - Tên loại (vận chuyển, kho bãi, nhân công, etc.)
    - `type` (text) - 'expense' hoặc 'revenue'
    - `created_at` (timestamptz)
    
  ### 5. items - Các mục trong work order
    - `id` (uuid, primary key)
    - `work_order_id` (uuid, foreign key) - Work order
    - `description` (text) - Mô tả item
    - `quantity` (numeric) - Số lượng
    - `unit` (text) - Đơn vị
    - `expense_type_id` (uuid, foreign key) - Loại chi phí
    - `expense_amount` (numeric) - Chi phí
    - `revenue_amount` (numeric) - Doanh thu
    - `profit` (numeric, generated) - Lãi lỗ (doanh thu - chi phí)
    - `created_at` (timestamptz)
    
  ### 6. invoices - Hóa đơn
    - `id` (uuid, primary key)
    - `item_id` (uuid, foreign key) - Item liên quan
    - `file_path` (text) - Đường dẫn file trong Supabase Storage
    - `file_name` (text) - Tên file
    - `uploaded_at` (timestamptz) - Thời gian upload

  ## Bảo mật
    - Bật RLS cho tất cả các bảng
    - Chỉ người dùng đã xác thực mới có thể truy cập và quản lý dữ liệu
*/

-- Create customers table
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text,
  phone text,
  address text,
  created_at timestamptz DEFAULT now()
);

-- Create shipments table
CREATE TABLE IF NOT EXISTS shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_number text UNIQUE NOT NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE CASCADE,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz DEFAULT now(),
  notes text
);

-- Create work_orders table
CREATE TABLE IF NOT EXISTS work_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid REFERENCES shipments(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  description text,
  created_at timestamptz DEFAULT now()
);

-- Create expense_types table
CREATE TABLE IF NOT EXISTS expense_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('expense', 'revenue')),
  created_at timestamptz DEFAULT now()
);

-- Create items table
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_order_id uuid REFERENCES work_orders(id) ON DELETE CASCADE,
  description text NOT NULL,
  quantity numeric DEFAULT 1,
  unit text DEFAULT 'pcs',
  expense_type_id uuid REFERENCES expense_types(id),
  expense_amount numeric DEFAULT 0,
  revenue_amount numeric DEFAULT 0,
  profit numeric GENERATED ALWAYS AS (revenue_amount - expense_amount) STORED,
  created_at timestamptz DEFAULT now()
);

-- Create invoices table
CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text NOT NULL,
  uploaded_at timestamptz DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_shipments_customer ON shipments(customer_id);
CREATE INDEX IF NOT EXISTS idx_shipments_created ON shipments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_work_orders_shipment ON work_orders(shipment_id);
CREATE INDEX IF NOT EXISTS idx_items_work_order ON items(work_order_id);
CREATE INDEX IF NOT EXISTS idx_invoices_item ON invoices(item_id);

-- Enable Row Level Security
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- RLS Policies for customers
CREATE POLICY "Users can view all customers"
  ON customers FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert customers"
  ON customers FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update customers"
  ON customers FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete customers"
  ON customers FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for shipments
CREATE POLICY "Users can view all shipments"
  ON shipments FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert shipments"
  ON shipments FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update shipments"
  ON shipments FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete shipments"
  ON shipments FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for work_orders
CREATE POLICY "Users can view all work orders"
  ON work_orders FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert work orders"
  ON work_orders FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update work orders"
  ON work_orders FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete work orders"
  ON work_orders FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for expense_types
CREATE POLICY "Users can view all expense types"
  ON expense_types FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert expense types"
  ON expense_types FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update expense types"
  ON expense_types FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete expense types"
  ON expense_types FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for items
CREATE POLICY "Users can view all items"
  ON items FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert items"
  ON items FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update items"
  ON items FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete items"
  ON items FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for invoices
CREATE POLICY "Users can view all invoices"
  ON invoices FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert invoices"
  ON invoices FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update invoices"
  ON invoices FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete invoices"
  ON invoices FOR DELETE
  TO authenticated
  USING (true);

-- Insert default expense types
INSERT INTO expense_types (name, type) VALUES
  ('Vận chuyển', 'expense'),
  ('Kho bãi', 'expense'),
  ('Nhân công', 'expense'),
  ('Nhiên liệu', 'expense'),
  ('Bảo hiểm', 'expense'),
  ('Dịch vụ khác', 'expense'),
  ('Doanh thu vận chuyển', 'revenue'),
  ('Doanh thu dịch vụ', 'revenue')
ON CONFLICT DO NOTHING;